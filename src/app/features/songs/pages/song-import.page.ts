import { guidedCompletionUrl } from '../../guide/guided-navigation';
import { Component, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IonBackButton, IonButton, IonButtons, IonCard, IonCardContent, IonCardHeader, IonCardTitle, IonCheckbox, IonContent, IonHeader, IonIcon, IonItem, IonLabel, IonList, IonListHeader, IonNote, IonSpinner, IonTitle, IonToolbar } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { arrowBack, cloudUploadOutline, documentTextOutline } from 'ionicons/icons';
import { finalize, TimeoutError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { BandContextService } from '../../../core/services/band-context.service';
import { SongImportReview, SongImportRow, SongService } from '../services/song.service';

type ImportKind = 'document' | 'spreadsheet';

@Component({
  standalone: true,
  imports: [IonBackButton, IonButton, IonButtons, IonCard, IonCardContent, IonCardHeader, IonCardTitle, IonCheckbox, IonContent, IonHeader, IonIcon, IonItem, IonLabel, IonList, IonListHeader, IonNote, IonSpinner, IonTitle, IonToolbar],
  templateUrl: './song-import.page.html',
})
export class SongImportPage {
  readonly review = signal<SongImportReview | null>(null);
  readonly selectedRows = signal<Set<number>>(new Set());
  readonly analyzing = signal(false);
  readonly importing = signal(false);
  readonly error = signal('');
  readonly result = signal('');
  readonly normalizeTitles = signal(false);
  readonly importKind = signal<ImportKind>('document');

  constructor(
    private readonly songsApi: SongService,
    private readonly bandContext: BandContextService,
    private readonly router: Router,
  ) {
    addIcons({ arrowBack, cloudUploadOutline, documentTextOutline });
  }

  chooseFile(input: HTMLInputElement): void {
    input.click();
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (this.analyzing() || this.importing()) return;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    const name = file.name.toLowerCase();
    const isDocument = /\.(pdf|docx)$/.test(name) || file.type === 'application/pdf';
    const isSpreadsheet = /\.(csv|txt|xls|xlsx)$/.test(name);
    if (!isDocument && !isSpreadsheet) {
      this.error.set('Formato non supportato. Usa PDF, Word DOCX, Excel, CSV o TXT.');
      return;
    }

    const bandId = this.bandContext.activeBandId;
    if (!bandId) {
      this.error.set('Seleziona prima una band.');
      return;
    }

    this.importKind.set(isDocument ? 'document' : 'spreadsheet');
    this.error.set('');
    this.result.set('');
    this.review.set(null);
    this.analyzing.set(true);

    const request = isDocument
      ? this.songsApi.reviewDocumentImport(file, bandId)
      : this.songsApi.reviewSpreadsheetImport(file, bandId);

    request.pipe(finalize(() => this.analyzing.set(false))).subscribe({
      next: (review) => {
        this.review.set(review);
        this.selectedRows.set(new Set(review.rows.filter((row) => row.ready && !row.duplicate_existing).map((row) => row.row_number)));
      },
      error: (error) => this.error.set(this.apiError(error, 'Non riesco ad analizzare il file.')),
    });
  }

  toggle(row: SongImportRow): void {
    if (!row.ready || row.duplicate_existing) return;
    const next = new Set(this.selectedRows());
    next.has(row.row_number) ? next.delete(row.row_number) : next.add(row.row_number);
    this.selectedRows.set(next);
  }

  isSelected(row: SongImportRow): boolean {
    return this.selectedRows().has(row.row_number);
  }

  confirm(): void {
    const review = this.review();
    if (!review || !this.selectedRows().size || this.importing()) return;

    this.error.set('');
    this.importing.set(true);
    const rows = review.rows.map((row) => ({
      row_number: row.row_number,
      selected: this.selectedRows().has(row.row_number),
      use_metadata: false,
      input: { title: this.displayTitle(row) },
    }));
    const request = this.importKind() === 'document'
      ? this.songsApi.confirmDocumentImport(review.import_token, rows)
      : this.songsApi.confirmSpreadsheetImport(review.import_token, rows);

    request.pipe(finalize(() => this.importing.set(false))).subscribe({
      next: (result) => {
        if (!result.created_count) {
          this.error.set('Nessun brano salvato. Verifica i dati delle righe selezionate prima di riprovare.');
          return;
        }
        if (result.skipped_count) {
          this.result.set(`${result.created_count} brani importati, ${result.skipped_count} non salvati. Torna al repertorio per controllare i brani importati.`);
          this.selectedRows.set(new Set());
          return;
        }
        this.result.set(`${result.created_count} ${result.created_count === 1 ? 'brano importato' : 'brani importati'}.`);
        const bandId = this.bandContext.activeBandId;
        const destination = guidedCompletionUrl(this.router.url, bandId ?? undefined, 'importazione');
        setTimeout(() => {
          if (destination) void this.router.navigateByUrl(destination);
          else void this.router.navigate(bandId ? ['/band', bandId, 'repertorio'] : ['/band']);
        }, 700);
      },
      error: (error) => this.error.set(this.apiError(error, 'Importazione non riuscita.')),
    });
  }

  displayTitle(row: SongImportRow): string {
    const title = row.input.title || '';
    if (!this.normalizeTitles() || title !== title.toLocaleUpperCase('it') || title === title.toLocaleLowerCase('it')) return title;
    return title.toLocaleLowerCase('it').replace(/\p{L}/u, (letter) => letter.toLocaleUpperCase('it'));
  }

  private apiError(error: unknown, fallback: string): string {
    if (error instanceof TimeoutError) {
      return 'L’analisi ha superato il tempo di attesa di due minuti. Il server potrebbe essere ancora al lavoro: attendi prima di riprovare.';
    }
    if (error instanceof HttpErrorResponse) {
      const body = error.error;
      if (body && typeof body === 'object') {
        const errors = body.errors;
        if (errors && typeof errors === 'object') {
          const messages = Object.values(errors).reduce<unknown[]>((all, messages) => all.concat(messages), []).filter((message): message is string => typeof message === 'string');
          if (messages.length) return messages.join(' · ');
        }
        if (typeof body.message === 'string' && body.message) return body.message;
        if (typeof body.error === 'string' && body.error) return body.error;
      }
      if (error.status === 0) return 'Non riesco a raggiungere il server. Verifica la connessione e che il backend sia avviato.';
      if (error.status === 413) return 'Il file supera la dimensione consentita dal server.';
      if (error.status === 429) return 'Hai raggiunto il limite di importazioni. Riprova più tardi.';
      if (error.status === 502 || error.status === 504) return 'Il server di importazione non ha risposto correttamente o in tempo. Riprova tra poco.';
      return `${fallback} (HTTP ${error.status})`;
    }
    return fallback;
  }
}

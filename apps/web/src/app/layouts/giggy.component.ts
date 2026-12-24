import { Component, inject, input, signal, OnDestroy } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';

interface Item {
  kind: 'gig' | 'rehearsal';
  place: string;
  date: string;
  status?: string;
}
interface Draft extends Item { city: string; placeId: number; notes: string }
type Reply = { draft: Draft } | { day: string; events: Item[] };
interface Dictation {
  lang: string;
  start(): void;
  abort(): void;
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onend: () => void;
  onerror: () => void;
}

@Component({
  selector: 'app-giggy',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './giggy.component.html',
  styleUrl: './giggy.component.css',
})
export class GiggyComponent implements OnDestroy {
  readonly bandId = input.required<number>();
  readonly bandName = input.required<string>();
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl + environment.apiPath;
  readonly open = signal(false);
  readonly busy = signal(false);
  readonly listening = signal(false);
  readonly draft = signal<Draft | null>(null);
  readonly events = signal<Item[]>([]);
  readonly notice = signal('');
  readonly message = signal('');
  private readonly speech = globalThis as typeof globalThis & {
    SpeechRecognition?: new () => Dictation;
    webkitSpeechRecognition?: new () => Dictation;
  };
  readonly recognition = this.speech.SpeechRecognition ?? this.speech.webkitSpeechRecognition;
  private mic?: Dictation;

  format(value: string) {
    const [day, time] = value.split(' ');
    return day.split('-').reverse().join('/') + (time ? ' · ' + time : '');
  }

  edit(value: string) {
    this.message.set(value);
    this.draft.set(null);
    this.notice.set('');
    this.events.set([]);
  }

  dictate() {
    if (!this.recognition || this.listening()) return;
    const mic = this.mic = new this.recognition();
    mic.lang = 'it-IT';
    mic.onresult = e => this.edit(e.results[0][0].transcript.slice(0, 600));
    mic.onend = () => this.listening.set(false);
    mic.onerror = () => {
      this.listening.set(false);
      this.notice.set('Dettatura non disponibile. Puoi scrivere qui sopra.');
    };
    this.listening.set(true);
    try { mic.start(); } catch { mic.onerror(); }
  }

  toggle() {
    if (this.listening()) this.mic?.abort();
    this.open.update(v => !v);
  }

  ngOnDestroy() { this.mic?.abort(); }

  async ask() {
    const message = this.message().trim();
    if (!message || this.busy() || this.listening() || this.draft()) return;
    this.edit(message);
    this.busy.set(true);
    try {
      const result = await firstValueFrom(this.http.post<Reply>(
        this.base + '/bands/' + this.bandId() + '/giggy', { message }));
      if ('draft' in result) {
        this.draft.set(result.draft);
      } else {
        this.events.set(result.events);
        const label = result.day ? this.format(result.day) : 'Prossimi impegni';
        this.notice.set(label + (result.events.length ? ' · fino a 10 risultati' : ' · Nessun evento trovato'));
      }
    } catch (error) {
      const code = error instanceof HttpErrorResponse ? error.status : 0;
      this.notice.set(code === 422
        ? 'Prova con una data, un orario e il nome esatto della sala o del locale. Puoi anche chiedere gli impegni di un giorno.'
        : code === 429 ? 'Troppe richieste. Riprova tra un minuto.' : 'Giggy non disponibile. Riprova più tardi.');
    } finally { this.busy.set(false); }
  }

  async confirm() {
    const d = this.draft();
    if (!d || this.busy()) return;
    this.busy.set(true);
    const rehearsal = d.kind === 'rehearsal';
    const details = rehearsal
      ? { rehearsal_room_id: d.placeId, start_time: d.date.slice(11), status: 'confirmed' }
      : { venue_id: d.placeId };
    try {
      await firstValueFrom(this.http.post(this.base + (rehearsal ? '/rehearses' : '/gigs'), {
        ...details, band_id: this.bandId(), date: d.date, notes: d.notes,
      }));
      this.edit('');
      this.notice.set((rehearsal ? 'Prova aggiunta' : 'Concerto aggiunto') + ' · ' + this.format(d.date) + ' · ' + d.place);
    } catch {
      this.draft.set(null);
      this.notice.set('Salvataggio non confermato. Controlla il calendario prima di riprovare.');
    } finally { this.busy.set(false); }
  }
}

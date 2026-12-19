import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Band, BandService } from '../../bands/api';
import { WorkspaceTopbarComponent } from '../../../shared/ui/workspace-topbar.component';

interface Track {
  id: number; title: string; city?: string; block: number; done: boolean[];
  notes?: string; lyrics?: string; audio?: string; deadline?: string;
}
interface Session {
  id: number; title: string; date: string; start_time?: string; end_time?: string;
  location?: string; notes?: string; status: string; production_track_ids?: number[];
}
interface Project {
  id: number; title: string; deadline?: string; tracks: Track[]; commitments: Session[];
}
interface Envelope<T> { data: T }
const emptySession = () => ({ title: '', date: '', start_time: '', end_time: '', location: '', notes: '', status: 'scheduled', production_track_ids: [] as number[] });
const blankTrack = () => ({ title: '', city: '', block: 1, done: Array<boolean>(7).fill(false), notes: '', lyrics: '', audio: '', deadline: '' });
const base = environment.apiUrl + environment.apiPath;

@Component({
  selector: 'app-production-page',
  standalone: true,
  host: { class: 'backstage-page' },
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [CommonModule, FormsModule, WorkspaceTopbarComponent],
  templateUrl: './production.page.html',
  styleUrls: ['./production.page.scss'],
})
export class ProductionPage implements OnInit {
  private http = inject(HttpClient);
  private route = inject(ActivatedRoute);
  private bandsApi = inject(BandService);
  readonly stages = ['Arrangiamento', 'Strumenti', 'Voci', 'Editing', 'Mix', 'Inviato al mastering', 'Master approvato'];
  readonly statuses = [{ key: 'scheduled', label: 'Da confermare' }, { key: 'confirmed', label: 'Confermato' }, { key: 'completed', label: 'Completato' }, { key: 'cancelled', label: 'Annullato' }];
  bands: Band[] = [];
  bandId = 0;
  projects: Project[] = [];
  project: Project | null = null;
  busy = false;
  error = '';
  info = '';
  saving = new Set<number>();
  detailId: number | null = null;
  projectTitle = '';
  projectDeadline = '';
  importTracks: unknown[] = [];
  newTrack = blankTrack();
  session = emptySession();
  editingSessionId: number | null = null;
  embed = false;
  fixedBandId = 0;
  filterBlock = 0;
  search = '';
  get selectedBandName() { return this.bands.find(b => b.id === this.bandId)?.name || ''; }
  get filteredTracks() { return (this.project?.tracks || []).filter(t => (!this.filterBlock || t.block === this.filterBlock) && t.title.toLocaleLowerCase().includes(this.search.trim().toLocaleLowerCase())); }
  get blocks() { return [...new Set((this.project?.tracks || []).map(t => t.block))].sort((a,b) => a-b); }
  statusLabel(status: string) { return this.statuses.find(s => s.key === status)?.label || status; }
  trackNames(ids?: number[]) { return (ids || []).map(id => this.project?.tracks.find(t => t.id === id)?.title).filter(Boolean).join(' · '); }

  async ngOnInit() {
    this.embed = this.route.snapshot.data['embed'] === true;
    try {
      this.bands = await firstValueFrom(this.bandsApi.listUserBands());
      const id = Number(this.route.snapshot.paramMap.get('bandId') || this.route.parent?.snapshot.paramMap.get('bandId') || 0);
      this.fixedBandId = id;
      if (id && !this.bands.some(b => b.id === id)) { this.error = 'Non hai accesso alla band richiesta.'; return; }
      if (id) await this.selectBand(id);
      else if (this.bands.length === 1) await this.selectBand(this.bands[0].id);
    } catch (e) { this.fail(e); }
  }
  get root() { return base + '/bands/' + this.bandId + '/production-projects'; }
  get detail() { return this.root + '/' + this.project?.id; }
  get average() {
    const t = this.project?.tracks ?? [];
    return t.length ? Math.round(t.reduce((sum, item) => sum + item.done.filter(Boolean).length, 0) * 100 / (t.length * 7)) : 0;
  }
  percent(t: Track) { return Math.round(t.done.filter(Boolean).length / 7 * 100); }
  count(stage: number) { return this.project?.tracks.filter(t => t.done[stage]).length ?? 0; }
  message(e: unknown): string {
    return (e as { error?: { message?: string } })?.error?.message || 'Operazione non riuscita. Riprova.';
  }
  fail(e: unknown) { this.error = this.message(e); }
  async selectBand(id: number) {
    if (this.fixedBandId && Number(id) !== this.fixedBandId) return;
    this.bandId = Number(id); this.project = null; this.projects = []; this.error = ''; this.info = '';
    if (!this.bandId) return;
    this.busy = true;
    try {
      this.projects = (await firstValueFrom(this.http.get<Envelope<Project[]>>(this.root))).data;
      const preferred = Number(this.route.snapshot.queryParamMap.get('project'));
      if (this.projects.some(p => p.id === preferred)) await this.selectProject(preferred);
      else if (preferred) { this.error = 'Il progetto richiesto non è disponibile per questa band.'; }
      else if (this.projects.length === 1) await this.selectProject(this.projects[0].id);
    } catch(e) { this.fail(e); } finally { this.busy = false; }
  }
  async selectProject(id: number) {
    if (!id) { this.project = null; this.filterBlock = 0; this.search = ''; return; }
    this.busy = true; this.error = ''; this.info = ''; this.filterBlock = 0; this.search = '';
    try {
      this.project = (await firstValueFrom(this.http.get<Envelope<Project>>(this.root + '/' + id))).data;
      this.session = emptySession(); this.editingSessionId = null; this.detailId = null;
    } catch(e) { this.fail(e); } finally { this.busy = false; }
  }
  async importFile(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      if (file.size > 2000000) throw new Error();
      const raw = JSON.parse(await file.text());
      const tracks = Array.isArray(raw) ? raw : raw.tracks;
      if (!Array.isArray(tracks) || tracks.length > 100 || !tracks.every(t => typeof t?.title === 'string' && Array.isArray(t.done) && t.done.length === 7 && t.done.every((v: unknown) => typeof v === 'boolean') && Number.isInteger(t.block) && t.block >= 1 && t.block <= 99)) throw new Error();
      this.importTracks = tracks.map(({ id, title, city, block, done, notes, lyrics, audio, deadline }) => ({
        id: typeof id === 'string' ? id : undefined, title, city, block, done, notes, lyrics, audio, deadline: deadline || null
      }));
      this.projectTitle = typeof raw.title === 'string' ? raw.title : this.projectTitle;
      this.projectDeadline = typeof raw.deadline === 'string' ? raw.deadline : this.projectDeadline;
      this.info = tracks.length + ' tracce pronte da importare'; this.error = '';
    } catch { this.error = 'File di produzione non valido.'; this.importTracks = []; }
  }
  async createProject() {
    if (!this.bandId || !this.projectTitle.trim()) return;
    this.busy = true; this.error = '';
    try {
      const result = await firstValueFrom(this.http.post<Envelope<Project>>(this.root, { title: this.projectTitle, deadline: this.projectDeadline || null, tracks: this.importTracks }));
      this.projects = [...this.projects, result.data]; this.project = result.data;
      this.projectTitle = ''; this.projectDeadline = ''; this.importTracks = []; this.info = 'Progetto creato.';
    } catch(e) { this.fail(e); } finally { this.busy = false; }
  }
  async toggle(t: Track, index: number, checked: boolean) {
    if (!this.project || this.saving.has(t.id)) return;
    this.error = ''; this.info = ''; this.saving.add(t.id);
    const previous = t.done[index]; t.done[index] = checked;
    try {
      const result = await firstValueFrom(this.http.patch<Envelope<Track>>(this.detail + '/tracks/' + t.id, { stage: index, checked }));
      t.done = result.data.done; this.info = 'Avanzamento salvato.';
    } catch(e) { t.done[index] = previous; this.fail(e); } finally { this.saving.delete(t.id); }
  }
  async saveTrack(t: Track) {
    this.error = ''; this.info = ''; this.saving.add(t.id);
    try {
      const { title, city, block, notes, lyrics, audio, deadline } = t;
      const result = await firstValueFrom(this.http.patch<Envelope<Track>>(this.detail + '/tracks/' + t.id, { title, city, block, notes, lyrics, audio, deadline: deadline || null }));
      Object.assign(t, result.data); this.info = 'Dettagli salvati.';
    } catch(e) { this.fail(e); } finally { this.saving.delete(t.id); }
  }
  async addTrack() {
    if (!this.project || !this.newTrack.title.trim()) return;
    this.busy = true; this.error = '';
    try {
      const result = await firstValueFrom(this.http.post<Envelope<Track>>(this.detail + '/tracks', { ...this.newTrack, deadline: this.newTrack.deadline || null }));
      this.project.tracks.push(result.data); this.newTrack = blankTrack(); this.info = 'Traccia aggiunta.';
    } catch(e) { this.fail(e); } finally { this.busy = false; }
  }
  editSession(s: Session) {
    this.editingSessionId = s.id;
    this.session = { title: s.title, date: s.date.slice(0,10), start_time: s.start_time?.slice(0,5) || '', end_time: s.end_time?.slice(0,5) || '', location: s.location || '', notes: s.notes || '', status: s.status, production_track_ids: [...(s.production_track_ids ?? [])] };
  }
  chooseTrack(id: number, selected: boolean) {
    this.session.production_track_ids = selected ? [...this.session.production_track_ids, id] : this.session.production_track_ids.filter(x => x !== id);
  }
  async saveSession() {
    if (!this.project || !this.session.title.trim() || !this.session.date) return;
    this.busy = true; this.error = '';
    try {
      const payload = { ...this.session, start_time: this.session.start_time || null, end_time: this.session.end_time || null };
      const request = this.editingSessionId ? this.http.put<Envelope<Session>>(this.detail + '/sessions/' + this.editingSessionId, payload) : this.http.post<Envelope<Session>>(this.detail + '/sessions', payload);
      const result = await firstValueFrom(request);
      this.project.commitments = [...this.project.commitments.filter(s => s.id !== result.data.id), result.data].sort((a,b) => a.date.localeCompare(b.date));
      this.session = emptySession(); this.editingSessionId = null; this.info = 'Appuntamento salvato nell’agenda GigSaw.';
    } catch(e) { this.fail(e); } finally { this.busy = false; }
  }
  resetSession() { this.session = emptySession(); this.editingSessionId = null; }
  widgetUrl() { return window.location.origin + '/widget/production/' + this.bandId + (this.project ? '?project=' + this.project.id : ''); }
  fullPageUrl() { return window.location.origin + '/band/' + this.bandId + '/produzione' + (this.project ? '?project=' + this.project.id : ''); }
  async copyWidget() { if (!this.project) return; try { await navigator.clipboard.writeText(this.widgetUrl()); this.info = 'Link widget copiato.'; } catch { this.info = this.widgetUrl(); } }
  safeLink(s?: string) { return s && /^https?:\/\//i.test(s) ? s : null; }
}

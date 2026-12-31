import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthService, User } from './auth.service';

export interface CpuProfile {
  slot: number;
  name: string | null;
  avatarUrl: string | null;
}

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private base = '/api/users';

  getCpus(): Observable<{ cpus: CpuProfile[] }> {
    return this.http.get<{ cpus: CpuProfile[] }>(`${this.base}/me/cpus`, {
      headers: this.auth.authHeaders(),
    });
  }

  updateCpu(slot: number, data: {
    name?: string;
    avatar?: Blob | null;
    removeAvatar?: boolean;
  }): Observable<{ cpu: CpuProfile }> {
    const form = new FormData();
    if (data.name !== undefined) form.append('name', data.name);
    if (data.avatar) form.append('avatar', data.avatar, 'cpu.png');
    if (data.removeAvatar) form.append('removeAvatar', 'true');
    return this.http.put<{ cpu: CpuProfile }>(
      `${this.base}/me/cpus/${slot}`, form, { headers: this.auth.authHeaders() },
    );
  }

  updatePlayerAvatar(data: {
    avatar?: Blob | null;
    removeAvatar?: boolean;
  }): Observable<{ user: User }> {
    const form = new FormData();
    if (data.avatar) form.append('avatar', data.avatar, 'player.png');
    if (data.removeAvatar) form.append('removeAvatar', 'true');
    return this.http.put<{ user: User }>(
      `${this.base}/me/avatar`, form, { headers: this.auth.authHeaders() },
    );
  }
}

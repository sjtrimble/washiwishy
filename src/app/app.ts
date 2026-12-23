import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

import { ToastOutlet } from './shared/ui/toast/toast-outlet';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet, ToastOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {}

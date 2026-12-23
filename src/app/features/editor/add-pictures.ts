import { Component, inject, input } from '@angular/core';

import { Button } from '../../shared/ui/button/button';
import { PictureImporter } from './picture-importer';

/** Button that opens the file picker. */
@Component({
  selector: 'app-add-pictures',
  imports: [Button],
  templateUrl: './add-pictures.html',
})
export class AddPictures {
  readonly label = input('Add pictures');

  private readonly importer = inject(PictureImporter);
  /** HEIC is left out on purpose: iPhones then hand over a JPEG instead. */
  protected readonly accept = 'image/jpeg,image/png,image/webp';

  protected add(picker: HTMLInputElement): void {
    void this.importer.addFiles([...(picker.files ?? [])], 'upload');
    // So choosing the same file again still counts as a change.
    picker.value = '';
  }
}

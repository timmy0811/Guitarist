import { DiagramGallery } from './DiagramGallery';
import { UiGallery } from './UiGallery';

export default function DevGalleryPage() {
  return <UiGallery extra={() => <DiagramGallery />} />;
}

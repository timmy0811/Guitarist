import { DiagramGallery } from './DiagramGallery';
import { MetronomeDemo } from './MetronomeDemo';
import { UiGallery } from './UiGallery';

export default function DevGalleryPage() {
  return (
    <UiGallery
      extra={(theme) => (
        <>
          <DiagramGallery />
          {theme === 'light' ? <MetronomeDemo /> : null}
        </>
      )}
    />
  );
}

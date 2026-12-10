import type { Metadata } from 'next';
import AngkorViewer from './AngkorViewer';

export const metadata: Metadata = {
  title: 'Angkor Wat Sunrise 3D — Kheng Chetra',
  description: 'A live 3D reconstruction of Angkor Wat being built, at sunrise.',
};

export default function AngkorPage() {
  return <AngkorViewer />;
}

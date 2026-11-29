import { LegalPage } from '@/components/LegalPage';
import { aiEnabled } from '@/lib/ai';
import { PRIVACY } from '@/lib/legal';

export default function Privacy() {
  const sections = aiEnabled ? PRIVACY : PRIVACY.filter((s) => s.h !== 'AI features (OpenAI)');
  return <LegalPage title="Privacy Policy" sections={sections} />;
}

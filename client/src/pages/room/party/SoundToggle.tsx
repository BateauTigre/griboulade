import { Volume2, VolumeX } from 'lucide-react';
import { Button } from '@/components/ui';
import { toggleSound, useSound } from '@/lib/sound';

export function SoundToggle() {
  const on = useSound((s) => s.on);
  return (
    <Button size="sm" color="white" onClick={toggleSound} aria-pressed={on} aria-label={on ? 'Couper les sons' : 'Activer les sons'} title={on ? 'Couper les sons' : 'Activer les sons'}>
      {on ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
    </Button>
  );
}

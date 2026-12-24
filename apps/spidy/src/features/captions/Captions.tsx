import {useStore} from '@/app/store';
import {captions} from '@/content/captions';

/** the picture becomes a comic panel while he flies: a paper frame and the narrator's box */
export function Captions() {
  const flight = useStore(s => s.flight);
  return (
    <div id="panel" data-on={flight !== null || undefined} aria-hidden="true">
      {captions.map((text, i) => (
        <p key={text} data-on={flight === i || undefined}>
          {text}
        </p>
      ))}
    </div>
  );
}

/* console errors and uncaught ones, from the moment the panel's code loads */
import {errors} from './log';

const say = (value: unknown) => (value instanceof Error ? `${value.name}: ${value.message}` : String(value));

export function catchErrors() {
  const own = console.error;
  console.error = (...args: unknown[]) => {
    errors.add(args.map(say).join(' ').slice(0, 400));
    own.apply(console, args);
  };
  addEventListener('error', e => errors.add(`uncaught: ${e.message} (${e.filename}:${e.lineno})`.slice(0, 400)));
  addEventListener('unhandledrejection', e => errors.add(`rejected: ${say(e.reason)}`.slice(0, 400)));
}

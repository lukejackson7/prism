import 'react';
declare module 'react' {
  type EffectCallback = () => void | Destructor | Promise<void>;
}

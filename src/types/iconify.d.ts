import 'react';

// <iconify-icon> web component (loaded from CDN in index.html), used throughout the original UI.
declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'iconify-icon': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & { icon: string };
    }
  }
}

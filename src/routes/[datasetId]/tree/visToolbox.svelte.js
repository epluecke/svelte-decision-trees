/* Pan/zoom functionality and tooltips for nodes and links. */
import panzoom from 'panzoom';
import tippy, {followCursor} from 'tippy.js';

// Tooltips
export function tooltip(node, content) {
  $effect(() => {
    const tooltip = tippy(node, { 
      followCursor: 'true',
      plugins: [followCursor],
      allowHTML: true,
      content: content
    });
    return tooltip.destroy;
  });
}

// Pan/zoom functionality
let instance;

export function initPanzoom(node) {
  instance = panzoom(node, {
    //transformOrigin: {x: 0.75, y: 0.5},
    maxZoom: 10,
    minZoom: 0.5,
    //initialZoom: 1,
    bounds: true,
    boundsPadding: 0.01,
    smoothScroll: false
  });
}
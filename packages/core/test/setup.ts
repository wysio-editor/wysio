afterEach(() => {
  document.body.innerHTML = '';
});

// jsdom does not implement layout for ranges; ProseMirror needs these when scrolling
// the selection into view.
if (!Range.prototype.getClientRects) {
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => new DOMRect();
}

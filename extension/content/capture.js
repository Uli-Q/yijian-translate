(function (root) {
  'use strict';
  const BLOCK = 'p,li,blockquote,pre,td,th,h1,h2,h3,h4,h5,h6,figcaption,article,section,main,div';
  const EXCLUDE = 'input,textarea,select,button,[contenteditable]:not([contenteditable="false"]),[role="textbox"],script,style,noscript,[hidden],[aria-hidden="true"],[data-yijian-host]';
  function element(node) { return node?.nodeType === 1 ? node : node?.parentElement; }
  function excluded(node) { return Boolean(element(node)?.closest(EXCLUDE)); }
  function hidden(node) {
    const el = element(node);
    if (!el || excluded(node)) return true;
    const style = getComputedStyle(el);
    return style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse' || !el.getClientRects().length;
  }
  function contextFor(range) {
    const start = element(range.startContainer), end = element(range.endContainer);
    const startBlock = start?.closest(BLOCK), endBlock = end?.closest(BLOCK);
    if (!startBlock || !endBlock) return { contextBefore: '', contextAfter: '' };
    // Walk outward from the exact selection boundaries, never read the entire page.
    function near(block, boundaryNode, offset, before) {
      const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, { acceptNode: n => hidden(n) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
      const limit = root.YijianCore.MAX_CONTEXT / 2;
      let result = '';
      if (boundaryNode.nodeType === 3 && block.contains(boundaryNode)) {
        if (!hidden(boundaryNode)) result = before ? boundaryNode.textContent.slice(Math.max(0, offset - limit), offset) : boundaryNode.textContent.slice(offset, offset + limit);
        walker.currentNode = boundaryNode;
      } else {
        const probe = range.cloneRange();
        probe.selectNodeContents(block);
        before ? probe.setEnd(boundaryNode, offset) : probe.setStart(boundaryNode, offset);
        // Element boundaries are uncommon; bound traversal and avoid collecting distant nodes.
        let node, matches = [];
        for (let count = 0; count < 2000 && (node = walker.nextNode()); count++) if (probe.intersectsNode(node)) matches.push(node);
        if (before) matches.reverse();
        for (const match of matches) { result = before ? match.textContent + result : result + match.textContent; if (result.length >= limit) break; }
        return before ? result.slice(-limit) : result.slice(0, limit);
      }
      let node;
      for (let count = 0; count < 2000 && result.length < limit && (node = before ? walker.previousNode() : walker.nextNode()); count++) result = before ? node.textContent.slice(-limit) + result : result + node.textContent.slice(0, limit);
      return before ? result.slice(-limit) : result.slice(0, limit);
    }
    return { contextBefore: near(startBlock, range.startContainer, range.startOffset, true), contextAfter: near(endBlock, range.endContainer, range.endOffset, false) };
  }
  function capture() {
    const selection = document.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) return null;
    const range = selection.getRangeAt(0);
    if (excluded(range.startContainer) || excluded(range.endContainer)) return null;
    const selectedText = selection.toString().trim();
    if (!selectedText || !/[a-z]/i.test(selectedText)) return null;
    const rects = [...range.getClientRects()].filter(rect => rect.width && rect.height);
    const first = rects.find(rect => rect.bottom > 0 && rect.top < innerHeight);
    if (!first) return null;
    return { input: { selectedText, ...contextFor(range) }, range: range.cloneRange(), rect: { left: first.left, top: first.top, bottom: first.bottom, width: first.width, height: first.height } };
  }
  root.YijianCapture = { capture, contextFor, excluded };
})(globalThis);

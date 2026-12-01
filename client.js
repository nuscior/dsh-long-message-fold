window.__ModuleLoader__.load({
  id: 'dsh-long-message-fold',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const NS = 'long-message-fold';
    /** Below this many visible characters a user message is never folded. */
    const MIN_CHARS = 600;
    /** Collapsed height in pixels; roughly ten to twelve lines of body text. */
    const CLAMP_PX = 320;
    /** Attribute this plugin puts on the shipped bubble to fold it. */
    const MARK = 'data-ltf-collapsed';

    const DICT = {
      expand: '展开全文',
      collapse: '收起',
    };
    const DICT_EN = {
      expand: 'Show full message',
      collapse: 'Collapse',
    };

    const STYLE = `
.dsh-ltf-host {
  position: absolute;
  z-index: 2;
  display: block;
}
.dsh-ltf-host[hidden] { display: none !important; }
.dsh-ltf-btn {
  width: 22px;
  height: 22px;
  padding: 0;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  cursor: pointer;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.18);
}
.dsh-ltf-btn:hover { color: var(--dsw-alias-brand-primary); }
.dsh-ltf-btn:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
.dsh-ltf-chevron { transition: transform 120ms ease; }
.dsh-ltf-btn[aria-expanded="true"] .dsh-ltf-chevron { transform: rotate(180deg); }
[data-message-bubble][${MARK}] {
  max-height: ${CLAMP_PX}px;
  overflow: hidden;
}
`;

    function countChars(bubble) {
      const text = (bubble.textContent || '').replace(/\s+/g, ' ').trim();
      return text.length;
    }

    /** Fold or unfold one shipped bubble; idempotent so repeated syncs are safe. */
    function syncBubble(bubble, state) {
      if (bubble === null || bubble === undefined) return;
      if (state.long && !state.open) bubble.setAttribute(MARK, '');
      else bubble.removeAttribute(MARK);
    }

    /**
     * Owns the chevron sitting in the bottom-right corner of one user message bubble.
     * The control stays mounted so the corner follows the bubble as it streams.
     */
    function LongMessageFold(props) {
      const hostRef = React.useRef(null);
      const bubbleRef = React.useRef(null);
      const [state, setState] = React.useState({ long: false, open: false });
      const stateRef = React.useRef(state);
      stateRef.current = state;

      const translate = React.useCallback((key, fallback) => {
        const t = props.t;
        if (typeof t !== 'function') return fallback;
        try {
          const value = t(key);
          return typeof value === 'string' && value.length > 0 ? value : fallback;
        } catch {
          return fallback;
        }
      }, [props.t]);

      React.useEffect(() => {
        const host = hostRef.current;
        if (host === null) return undefined;

        let live = true;
        let bubble = null;

        /** Nearest ancestor that holds this row's bubble; the row itself in shipped Chat. */
        const findRow = () => {
          let scope = host.parentElement;
          for (let depth = 0; scope !== null && depth < 3; depth += 1) {
            if (scope.querySelector('[data-message-bubble]') !== null) return scope;
            scope = scope.parentElement;
          }
          return null;
        };
        const row = findRow();
        if (row === null) return undefined;

        const staticRow = window.getComputedStyle(row).position === 'static';
        if (staticRow) row.style.position = 'relative';

        const place = () => {
          if (!live || bubble === null) return;
          const rowRect = row.getBoundingClientRect();
          const bubbleRect = bubble.getBoundingClientRect();
          if (bubbleRect.height < 8) return;
          host.style.left = `${Math.round(bubbleRect.right - rowRect.left - 28)}px`;
          host.style.top = `${Math.round(bubbleRect.bottom - rowRect.top - 26)}px`;
        };

        const measure = () => {
          if (!live) return;
          const found = row.querySelector('[data-message-bubble]');
          if (found !== null) {
            bubble = found;
            bubbleRef.current = found;
            resizer.observe(found);
          }
          if (bubble === null) return;
          const chars = countChars(bubble);
          const next = {
            long: chars >= MIN_CHARS,
            open: stateRef.current.open,
          };
          // Keep a replaced bubble node in sync even when the text did not change.
          syncBubble(bubble, next);
          place();
          const previous = stateRef.current;
          if (previous.long === next.long) return;
          stateRef.current = next;
          setState(next);
        };

        const resizer = new ResizeObserver(place);

        measure();
        const observer = new MutationObserver(measure);
        observer.observe(row, { childList: true, subtree: true, characterData: true });
        const onResize = () => place();
        window.addEventListener('resize', onResize);
        return () => {
          live = false;
          observer.disconnect();
          resizer.disconnect();
          window.removeEventListener('resize', onResize);
          syncBubble(bubbleRef.current, { long: false, open: false });
          if (staticRow) row.style.position = '';
        };
      }, []);

      const toggle = React.useCallback(() => {
        const previous = stateRef.current;
        const next = { long: previous.long, open: !previous.open };
        stateRef.current = next;
        syncBubble(bubbleRef.current, next);
        setState(next);
      }, []);

      const label = state.open
        ? translate('collapse', DICT.collapse)
        : translate('expand', DICT.expand);

      return h('div', { ref: hostRef, className: 'dsh-ltf-host', hidden: !state.long },
        state.long
          ? h('button', {
            type: 'button',
            className: 'dsh-ltf-btn',
            title: label,
            'aria-label': label,
            'aria-expanded': state.open ? 'true' : 'false',
            onClick: toggle,
          }, h('svg', {
            className: 'dsh-ltf-chevron',
            width: 14,
            height: 14,
            viewBox: '0 0 16 16',
            'aria-hidden': 'true',
            focusable: 'false',
          }, h('path', {
            d: 'M4 6.5 L8 10.5 L12 6.5',
            fill: 'none',
            stroke: 'currentColor',
            strokeWidth: 2,
            strokeLinecap: 'round',
            strokeLinejoin: 'round',
          })))
          : null);
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => {
          const el = document.createElement('style');
          el.setAttribute('data-long-message-fold', '');
          el.textContent = STYLE;
          document.head.append(el);
          return () => el.remove();
        }, 'long-message-fold: styles');

        try {
          ctx.effect(() => ctx.locale.register(NS, {
            zh: DICT,
            en: DICT_EN,
          }), 'long-message-fold: locale');
        } catch {
          // Missing dictionaries degrade to the Chinese fallbacks above.
        }

        ctx.slots.inject('conversation.chat.user.before', () => ctx.slots.register({
          name: 'conversation.chat.user.before',
          order: 100,
          locale: NS,
          select: (owner) => (owner !== null && owner !== undefined && owner.kind === 'user' ? { fold: true } : null),
        }, LongMessageFold));
      },
    };
  },
});

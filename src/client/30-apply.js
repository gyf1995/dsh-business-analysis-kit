function FooterEntry({ ctx, wide }) {
  const t = useT(ctx);
  const [active, setActive] = useState(() => {
    try { return ctx.layout.panelInfo.getSnapshot().activePanelId === PANEL_ID; } catch { return false; }
  });
  useEffect(() => {
    let info;
    try { info = ctx.layout.panelInfo; } catch { return undefined; }
    if (!info || typeof info.subscribe !== 'function') return undefined;
    const read = () => setActive(info.getSnapshot().activePanelId === PANEL_ID);
    read();
    return info.subscribe(read);
  }, [ctx]);
  const label = t('Business analysis');
  return h(React.Fragment, null,
    h('style', null, FOOTER_CSS),
    h('button', {
      type: 'button',
      className: cx('ba-footer-entry', wide && 'ba-footer-entry-wide'),
      title: label,
      'aria-label': label,
      'aria-pressed': active,
      onClick: () => ctx.layout.selectPanel(active ? null : PANEL_ID),
    },
    h('span', { className: 'ba-footer-icon', 'aria-hidden': true }, h(Icon, { name: 'brand', size: 16 })),
    wide ? h('span', { className: 'ba-footer-entry-label' }, label) : null));
}

return {
  inject: ['slots', 'locale', 'layout'],
  apply(ctx) {
    ctx.locale.register(NS, 'zh', ZH_STRINGS);
    ctx.locale.register(NS, 'en', EN_STRINGS);
    const store = createWorkbenchStore();

    ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
      name: 'sidebar.footer.action',
      id: `${PANEL_ID}-entry`,
      order: 7,
    }, (props) => h(FooterEntry, { ctx, wide: Boolean(props && props.wide) })));

    ctx.slots.inject('main', () => ctx.slots.register({
      name: 'main',
      key: PANEL_ID,
    }, () => h(WorkbenchPage, { ctx, store })));

    ctx.slots.inject('conversation.chat.selection-actions', () => ctx.slots.register({
      name: 'conversation.chat.selection-actions',
      id: 'business-analysis-translate',
      order: 10,
    }, (props) => h(TranslateSelectionAction, {
      ctx,
      readText: props.readText,
      clearSelection: props.clearSelection,
      dismiss: props.dismiss,
    })));

    ctx.slots.inject('shell.overlay', () => ctx.slots.register({
      name: 'shell.overlay',
      id: 'business-analysis-translate-overlay',
      order: 20,
    }, () => h(TranslateOverlay, { ctx })));
  },
};

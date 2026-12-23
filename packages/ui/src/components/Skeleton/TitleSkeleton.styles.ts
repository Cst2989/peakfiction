import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// Stand-ins for the title page, laid out exactly like it: on phones a small cover beside the
// names, then your entry, then facts and ratings; from 1024px a cover-headed rail on the left.
// The switch is done in CSS, not in code, so the right shape is there on the very first paint.
const block = { borderRadius: t.radius.sm, backgroundColor: t.color.surfaceRaised } as const;
const pill = { height: t.layout.touchMin, borderRadius: t.radius.pill, backgroundColor: t.color.surfaceRaised } as const;

export const styles = defineStyles('TitleSkeleton', {
  slots: {
    root: { gap: t.space[6] },
    rail: { gap: t.space[5] },
    head: { flexDirection: 'row', gap: t.space[4], alignItems: 'flex-start' },
    cover: { ...block, width: t.layout.coverWFeed, aspectRatio: 2 / 3 },
    info: { gap: t.space[6] },
    // The names block is drawn twice and shown once: beside the cover on phones, heading the wide column on desktop.
    namesPhone: { flex: 1, gap: t.space[2] },
    namesWide: { display: 'none', gap: t.space[3] },
    heading: { ...block, height: t.space[6], width: '60%' },
    line: { ...block, height: t.space[3], width: '35%' },
    lineLong: { ...block, height: t.space[3], width: '55%' },
    label: { ...block, height: t.space[2], width: '20%' },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] },
    pill: { ...pill, width: '30%' },
    pillWide: { ...pill, width: '40%' },
    chip: { ...block, borderRadius: t.radius.pill, height: t.space[5], width: '18%' },
    square: { ...block, width: t.layout.touchMin, height: t.layout.touchMin },
    group: { gap: t.space[2] },
    field: { ...block, borderRadius: t.radius.md, height: t.layout.coverWFeed },
    facts: { gap: t.space[4] },
    fact: { gap: t.space[2] },
    factLabel: { ...block, height: t.space[2], width: '30%' },
    factChip: { ...block, borderRadius: t.radius.pill, height: t.space[5], width: '25%' },
  },
  media: {
    lg: {
      slots: {
        root: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space[7] },
        rail: { width: t.layout.railWidth },
        head: { flexDirection: 'column' },
        cover: { width: '100%' },
        namesPhone: { display: 'none' },
        namesWide: { display: 'flex' },
        info: { flex: 1 },
        heading: { height: t.space[7] },
        facts: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space[5] },
        chip: { width: '12%' },
        fact: { width: '22%' },
        factLabel: { width: '50%' },
        factChip: { width: '45%' },
      },
    },
  },
});

export const communityStyles = defineStyles('CommunitySkeleton', {
  slots: {
    root: { gap: t.space[6] },
    section: { gap: t.space[4] },
    label: { ...block, height: t.space[2], width: '25%' },
    scoreLine: { flexDirection: 'row', alignItems: 'center', gap: t.space[3] },
    big: { ...block, height: t.space[7], width: t.space[7] },
    line: { ...block, height: t.space[3], width: '30%' },
    bars: { gap: t.space[2] },
    barRow: { flexDirection: 'row', alignItems: 'center', gap: t.space[3] },
    barLabel: { ...block, height: t.space[3], width: t.space[5] },
    bar: { ...block, flex: 1, height: t.layout.barHeight },
    review: { gap: t.space[3], paddingBlock: t.space[4], borderBottomWidth: 1, borderColor: t.color.line },
    who: { flexDirection: 'row', alignItems: 'center', gap: t.space[3] },
    avatar: { width: t.layout.avatarMd, height: t.layout.avatarMd, borderRadius: t.radius.pill, backgroundColor: t.color.surfaceRaised },
    whoLines: { flex: 1, gap: t.space[2] },
    text: { ...block, height: t.space[3], width: '90%' },
    textShort: { ...block, height: t.space[3], width: '60%' },
    posters: { flexDirection: 'row', gap: t.space[4], overflow: 'hidden' },
    poster: { ...block, width: t.layout.coverWMd, aspectRatio: 2 / 3 },
  },
});

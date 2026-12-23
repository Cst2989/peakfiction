import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Pulse } from '../../primitives/Pulse';
import { communityStyles, styles } from './TitleSkeleton.styles';

const times = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Stand-in for ratings, reviews and similar titles, shaped like each of them. */
export function CommunitySkeleton({ label = 'Loading ratings and reviews', bare }: { label?: string; /** Inside another skeleton: no pulse or label of its own. */ bare?: boolean }) {
  const s = useStyles(communityStyles);
  const body = (
    <>
      <Box style={s.section}>
        <Box style={s.label} />
        <Box style={s.scoreLine}><Box style={s.big} /><Box style={s.line} /></Box>
        <Box style={s.bars}>{times(10).map((i) => <Box key={i} style={s.barRow}><Box style={s.barLabel} /><Box style={s.bar} /><Box style={s.barLabel} /></Box>)}</Box>
      </Box>
      <Box style={s.section}>
        <Box style={s.label} />
        <Box>
          {times(2).map((i) => (
            <Box key={i} style={s.review}>
              <Box style={s.who}><Box style={s.avatar} /><Box style={s.whoLines}><Box style={s.line} /><Box style={s.label} /></Box></Box>
              <Box style={s.text} /><Box style={s.textShort} />
            </Box>
          ))}
        </Box>
      </Box>
      <Box style={s.section}>
        <Box style={s.label} />
        <Box style={s.posters}>{times(5).map((i) => <Box key={i} style={s.poster} />)}</Box>
      </Box>
    </>
  );
  return bare ? <Box style={s.root}>{body}</Box> : <Pulse style={s.root} label={label} testID="community-loading">{body}</Pulse>;
}

/** Stand-in for the whole title page. */
export function TitleSkeleton({ label = 'Loading this title', testID = 'title-loading' }: { label?: string; testID?: string }) {
  const s = useStyles(styles);
  const names = (
    <>
      <Box style={s.heading} />
      <Box style={s.line} />
      <Box style={s.lineLong} />
      <Box style={s.row}>{times(4).map((i) => <Box key={i} style={s.chip} />)}</Box>
      <Box style={s.row}><Box style={s.pill} /><Box style={s.pill} /></Box>
    </>
  );
  return (
    <Pulse style={s.root} label={label} testID={testID}>
      <Box style={s.rail}>
        <Box style={s.head}>
          <Box style={s.cover} />
          <Box style={s.namesPhone}>{names}</Box>
        </Box>
        <Box style={s.group}><Box style={s.label} /><Box style={s.row}><Box style={s.pillWide} /><Box style={s.pillWide} /><Box style={s.pillWide} /><Box style={s.pill} /><Box style={s.pill} /></Box></Box>
        <Box style={s.group}><Box style={s.label} /><Box style={s.row}><Box style={s.square} /><Box style={s.pill} /><Box style={s.square} /></Box></Box>
        <Box style={s.group}><Box style={s.label} /><Box style={s.row}>{times(10).map((i) => <Box key={i} style={s.square} />)}</Box></Box>
        <Box style={s.group}><Box style={s.label} /><Box style={s.field} /></Box>
      </Box>
      <Box style={s.info}>
        <Box style={s.namesWide}>{names}</Box>
        <Box style={s.facts}>
          {times(4).map((i) => <Box key={i} style={s.fact}><Box style={s.factLabel} /><Box style={s.row}><Box style={s.factChip} /><Box style={s.factChip} /></Box></Box>)}
        </Box>
        <CommunitySkeleton bare />
      </Box>
    </Pulse>
  );
}

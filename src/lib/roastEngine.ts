import type {
  EvaluatedCourse,
  RoastPerspective,
  SemesterEvaluation,
} from '../types/r25';

export interface RoastVerdict {
  tierId:
    | 'IDLE'
    | 'BACKLOG'
    | 'WEAPON'
    | 'NINE_POINTER'
    | 'TRAP_89'
    | 'MID'
    | 'CRITICAL';
  verdictBadge: string;
  headline: string;
  subline: string;
  auraDelta: number;
  auraLabel: string;
  accentTone: 'rage' | 'green' | 'amber' | 'neutral';
  perspectiveCopy: {
    genz: string;
    placement: {
      tierLabel: string;
      summary: string;
      eligibility: Array<{
        tier: string;
        cutoff: string;
        eligible: boolean;
      }>;
    };
    relatives: string;
  };
}

export function generateRoastVerdict(
  evalResult: SemesterEvaluation
): RoastVerdict {
  if (!evalResult.hasAnyActiveInput) {
    return {
      tierId: 'IDLE',
      verdictBadge: 'AWAITING MARKS',
      headline: 'Drop your Eduprime screenshot or slide SEE marks to get roasted.',
      subline: 'Zero fake numbers loaded. Enter your real SE-1/SE-2 or Semester Grades.',
      auraDelta: 0,
      auraLabel: '0 AURA',
      accentTone: 'neutral',
      perspectiveCopy: {
        genz: 'Clean slate. Enter marks or upload Eduprime screenshots to reveal your fate.',
        placement: {
          tierLabel: 'PENDING INPUT',
          summary: 'Enter your subject grades or SEE projections to check placement filter cutoffs.',
          eligibility: [
            { tier: 'Day-0 Product', cutoff: '9.00+ SGPA · 0 Backlogs', eligible: false },
            { tier: 'Dream Tier', cutoff: '8.50+ SGPA · 0 Backlogs', eligible: false },
            { tier: 'Standard / Core', cutoff: '7.50+ SGPA · 0 Backlogs', eligible: false },
          ],
        },
        relatives: 'Sharma-ji’s son is already checking his portal. Your turn.',
      },
    };
  }

  const { sgpa, backlogCount, detainedCount, biggestAuraDrain } = evalResult;
  const drainNote = biggestAuraDrain
    ? `Biggest Aura Drain: ${biggestAuraDrain.course.courseTitle} (-${biggestAuraDrain.auraPointsLost} Credit-Points Lost).`
    : 'Zero credit-points dropped so far.';

  if (backlogCount > 0 || detainedCount > 0) {
    const auraDelta = -2500 * Math.max(1, backlogCount) - detainedCount * 1000;
    const detainedPrefix =
      detainedCount > 0 ? `${detainedCount} Detention Alert(s) + ` : '';
    return {
      tierId: 'BACKLOG',
      verdictBadge: 'COOKED · SUPPLY ARC',
      headline: `${detainedPrefix}${backlogCount} Backlog(s). Start practicing "Bro skills matter more than CGPA."`,
      subline: drainNote,
      auraDelta,
      auraLabel: `${auraDelta} AURA`,
      accentTone: 'rage',
      perspectiveCopy: {
        genz: `Active backlog detected. Supply exam registration is calling your name louder than campus placements.`,
        placement: {
          tierLabel: 'BACKLOG-BLOCKED',
          summary: 'Hard-filtered from Day-0, Dream, and Standard campus drives until active backlogs are cleared.',
          eligibility: [
            { tier: 'Day-0 Product', cutoff: '9.00+ · 0 Backlogs', eligible: false },
            { tier: 'Dream Tier', cutoff: '8.50+ · 0 Backlogs', eligible: false },
            { tier: 'Standard / Core', cutoff: '7.50+ · 0 Backlogs', eligible: false },
          ],
        },
        relatives: `"Beta, what happened in ${biggestAuraDrain?.course.courseTitle ?? 'internals'}? My neighbour's son got 9.4 in CSE!"`,
      },
    };
  }

  if (sgpa >= 9.2) {
    return {
      tierId: 'WEAPON',
      verdictBadge: 'ACADEMIC WEAPON',
      headline: 'Touch grass immediately. You ruined the curve for the whole section.',
      subline: drainNote,
      auraDelta: 5000,
      auraLabel: '+5000 AURA',
      accentTone: 'green',
      perspectiveCopy: {
        genz: 'Zero mercy to the relative grading curve. Dean’s list speedrun complete.',
        placement: {
          tierLabel: 'DAY-0 UNLOCKED',
          summary: 'Clears every single CGPA cutoff at VNR VJIET placements including 9.0+ Day-0 Product giants.',
          eligibility: [
            { tier: 'Day-0 Product', cutoff: '9.00+ · 0 Backlogs', eligible: true },
            { tier: 'Dream Tier', cutoff: '8.50+ · 0 Backlogs', eligible: true },
            { tier: 'Standard / Core', cutoff: '7.50+ · 0 Backlogs', eligible: true },
          ],
        },
        relatives: '"Proud moment! Forwarded your marks memo to 14 family WhatsApp groups with 7 rose emojis."',
      },
    };
  }

  if (sgpa >= 9.0) {
    return {
      tierId: 'NINE_POINTER',
      verdictBadge: '9-POINTER PRIVILEGE',
      headline: "Barely safe from placement filters. One bad 1-credit lab and it's over.",
      subline: drainNote,
      auraDelta: 1500,
      auraLabel: '+1500 AURA',
      accentTone: 'green',
      perspectiveCopy: {
        genz: 'You survived on the right side of the 9.00 velvet rope. Protect that decimal at all costs.',
        placement: {
          tierLabel: '9.0+ DAY-0 SAFE',
          summary: 'Eligible for 9.0+ Day-0 shortlists, though zero margin remains before dropping into the 8.9 trap.',
          eligibility: [
            { tier: 'Day-0 Product', cutoff: '9.00+ · 0 Backlogs', eligible: true },
            { tier: 'Dream Tier', cutoff: '8.50+ · 0 Backlogs', eligible: true },
            { tier: 'Standard / Core', cutoff: '7.50+ · 0 Backlogs', eligible: true },
          ],
        },
        relatives: '"9 point something is good beta, next sem aim for 9.8 like your cousin in Hyderabad."',
      },
    };
  }

  if (sgpa >= 8.8) {
    return {
      tierId: 'TRAP_89',
      verdictBadge: 'THE 8.9 TRAGEDY',
      headline: 'Enjoy explaining that missing 0.1 to Indian parents and Day-0 filters.',
      subline: drainNote,
      auraDelta: -900,
      auraLabel: '-900 AURA',
      accentTone: 'amber',
      perspectiveCopy: {
        genz: 'Peak heartbreak: too high to complain openly, too low for strict 9.0+ resume shortlists.',
        placement: {
          tierLabel: 'DREAM TIER (DAY-0 BLOCKED)',
          summary: 'Qualifies for 8.5+ Dream companies, but misses strict 9.00+ Day-0 Product automated filters.',
          eligibility: [
            { tier: 'Day-0 Product', cutoff: '9.00+ · 0 Backlogs', eligible: false },
            { tier: 'Dream Tier', cutoff: '8.50+ · 0 Backlogs', eligible: true },
            { tier: 'Standard / Core', cutoff: '7.50+ · 0 Backlogs', eligible: true },
          ],
        },
        relatives: `"8.9?! Why not 9.0? Did you waste time on college fests instead of ${biggestAuraDrain?.course.courseTitle ?? 'studying'}?"`,
      },
    };
  }

  if (sgpa >= 7.5) {
    return {
      tierId: 'MID',
      verdictBadge: 'AGGRESSIVELY MID',
      headline: "Peak 'I will lock in from Monday' energy. Pure backbench comfort.",
      subline: drainNote,
      auraDelta: -400,
      auraLabel: '-400 AURA',
      accentTone: 'amber',
      perspectiveCopy: {
        genz: 'Living off one-night-before-exam PDFs and pure vibes. Not failing, not thriving.',
        placement: {
          tierLabel: sgpa >= 8.5 ? 'DREAM TIER' : 'STANDARD ELIGIBLE',
          summary:
            sgpa >= 8.5
              ? 'Safe for 8.5+ Dream and Standard drives, but locked out of 9.0+ Day-0 filters.'
              : 'Clears 7.5+ Standard drives, but locked out of 8.5+ Dream and 9.0+ Day-0 shortlists.',
          eligibility: [
            { tier: 'Day-0 Product', cutoff: '9.00+ · 0 Backlogs', eligible: false },
            { tier: 'Dream Tier', cutoff: '8.50+ · 0 Backlogs', eligible: sgpa >= 8.5 },
            { tier: 'Standard / Core', cutoff: '7.50+ · 0 Backlogs', eligible: true },
          ],
        },
        relatives: '"Are you attending classes or only canteen? Next semester better bring 9 pointer!"',
      },
    };
  }

  return {
    tierId: 'CRITICAL',
    verdictBadge: 'CRITICAL SKILL ISSUE',
    headline: 'Bro is donating tuition fees to VNR VJIET charity. Open Unit-1 now.',
    subline: drainNote,
    auraDelta: -3000,
    auraLabel: '-3000 AURA',
    accentTone: 'rage',
    perspectiveCopy: {
      genz: 'Even ChatGPT cannot carry these internal marks without a generational SEE clutch.',
      placement: {
        tierLabel: 'FILTER RISK (<7.50)',
        summary: 'Below the 7.50 benchmark used by most Dream and Core drives. Needs immediate high-credit recovery.',
        eligibility: [
          { tier: 'Day-0 Product', cutoff: '9.00+ · 0 Backlogs', eligible: false },
          { tier: 'Dream Tier', cutoff: '8.50+ · 0 Backlogs', eligible: false },
          { tier: 'Standard / Core', cutoff: '7.50+ · 0 Backlogs', eligible: false },
        ],
      },
      relatives: '"Switch off your phone right now and sit with your books until graduation."',
    },
  };
}

export function formatBiggestAuraDrainText(drain: EvaluatedCourse | null): string {
  if (!drain) return 'No credit-points lost';
  return `${drain.course.courseTitle} (-${drain.auraPointsLost} Credit-Pts)`;
}

export function getPerspectiveHeadline(
  verdict: RoastVerdict,
  perspective: RoastPerspective
): string {
  if (perspective === 'genz') return verdict.headline;
  if (perspective === 'relatives') return verdict.perspectiveCopy.relatives;
  return verdict.perspectiveCopy.placement.summary;
}

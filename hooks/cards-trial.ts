import type { PlaceStyle, StepsTitle } from './theme'
import { PLACE_STYLES, STEPS_TITLES } from './theme'
import type { Picks, TrialSpec } from './trials'
import { chosen } from './trials'

const PLACE_SAY: Record<PlaceStyle, string> = {
  underline: 'each place name in its color, underlined',
  chip: 'each place name on its color, in readable ink',
  tint: 'each place name in its color, on that color tinted into the background',
  text: 'each place name in bold, in its color',
}

const TITLE_SAY: Record<StepsTitle, string> = {
  strip: 'the set title on a full-width band in the color of a ## heading',
  tint: 'the set title on a softer band, in the heading color',
  rule: 'the set title followed by a thin rule',
}

type CardsVariable = 'placeStyle' | 'stepsTitle'

export const CARDS_TRIAL: TrialSpec<CardsVariable> = {
  name: 'cards',
  title: 'Card looks',
  variables: [
    { name: 'placeStyle', what: 'how hand-off and step cards draw a place name', options: PLACE_STYLES.map(short => ({ short, say: PLACE_SAY[short] })) },
    { name: 'stepsTitle', what: 'how the title of a set of steps draws', options: STEPS_TITLES.map(short => ({ short, say: TITLE_SAY[short] })) },
  ],
  checks: [
    { id: '1', text: 'cards sit 2 columns in and are as wide as the reply text' },
    { id: '2', text: 'a Claude reply with cards and long text after them: once the cards scroll off screen, the reply ends with the [↑ …] pointer and ≡' },
    { id: '3', text: 'a click on the pointer brings the first card to the top' },
    { id: '4', text: 'a click on a command in the ≡ list jumps to its card' },
    { id: '5', text: 'the ○ under a step number cycles ✓ ✗ ○ on a real steps call' },
    { id: '6', text: '/prismantis try alone lists the open trials' },
    { id: '7', text: 'a hand-off command longer than the card wraps inside the card' },
    { id: '8', text: "a card's details button opens and closes its details" },
  ],
}

export type CardsLook = { placeStyle: PlaceStyle; stepsTitle: StepsTitle }

export const cardsLook = (picks: Picks): CardsLook => {
  const pick = chosen(CARDS_TRIAL, picks)
  return { placeStyle: PLACE_STYLES[pick('placeStyle') - 1]!, stepsTitle: STEPS_TITLES[pick('stepsTitle') - 1]! }
}

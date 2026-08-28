/**
 * Static copy for the conversation surface.
 *
 * The opener is fixed rather than generated, for three reasons: the screen
 * should say something the instant he opens it, an empty chat box is the most
 * intimidating thing in software, and a first line that costs an API call is a
 * first line that can fail. Everything after it is `chatStep`.
 *
 * Every opener asks what he **notices** about her, never for an assessment of
 * her — `spec-personalization.md` §1. Most of them are the *generous* kind: they
 * collect very little, and the point is that answering puts him back in front of
 * something good. A portrait built mostly from these can only read as
 * affectionate, which is what makes the moved-not-humiliated test survivable.
 */

/** Sits under the heading. States the trade plainly: tell me, and I get useful. */
export const CHAT_INTRO_ES =
  'Háblame de ella, y de lo vuestro. Sin eso te doy cosas que le sirven a cualquier pareja; con eso, empiezan a serviros a vosotros.';

export const CHAT_OPENERS_ES = [
  '¿Qué hace ella que te siga haciendo gracia después de todo este tiempo?',
  'Cuéntame algo suyo que no salga en ninguna foto.',
  '¿Qué es lo que más le gusta hacer un domingo sin planes?',
  '¿Cuándo la viste contenta de verdad por última vez, y con qué?',
  'Dime una cosa que hace ella y que dejaste de mirar hace años.',
] as const;

/** Placeholder in the box. Lowers the bar: this is not an essay. */
export const CHAT_PLACEHOLDER_ES = 'Lo que sea, como te salga';

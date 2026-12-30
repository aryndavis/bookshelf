// Small settings you might want to change.
export const config = {
  libraryName: 'Aryn’s Library',
  /**
   * Whose library opens at the site's root address (the site_owner row's user id). Knowing it up front lets the
   * books load while the app checks it with library_for(), instead of after. Not a secret: every public request for
   * the books names it. If it's ever wrong, the check corrects it and the books load again.
   */
  siteOwnerId: '1650554e-5612-47ec-8813-68b06d17a07b',
  /** Default loan length when checking a book out. */
  loanDays: 21,
  /** Books acquired within this many days show on the New Arrivals shelf. */
  newArrivalDays: 45,
}

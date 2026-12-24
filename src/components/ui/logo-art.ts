/** The SHOODO logo as clean shapes, in the coordinates of the original artwork. */
export const BRAND = { brown: "#3d1d0b", orange: "#fe7203", lilac: "#c69fe9", cream: "#fef9f4" };
export const LOGO_BOX = "158 330 1224 376";
export const MARK_BOX = "158 330 354 376";

export const POLE = "M186.2 465.5L237.6 675";
export const RAYS = ["M388 389L400 345.5", "M427.5 405L463 364", "M458 438.5L496.5 422.5"];
export const ORANGE = "M205 474C236 430 278 404 313 404C340 404 352 424 361 437C368 447 375 449 383 448C395 446 404 437 416 437C428 437 433.5 447 432 460C429 488 406 522 381 522C357 522 346 508 324 508C290 508 260 532 228 566Z";
export const LILAC = "M230 565C262 533 290 516.5 322 516.5C351 516.5 370 542 399 542C421 542 437 527 458 527C470 527 475 537 472 551C465 583 437 637.5 391 637.5C360 637.5 345 619 320 619C294 619 272 638 250 660Z";

/** A ring: the o's, and the bowl of the d. */
const ring = (cx: number, rx = 70.3) => `M${cx - rx} 553.5a${rx} 77 0 1 0 ${2 * rx} 0a${rx} 77 0 1 0 ${-2 * rx} 0ZM${cx - 29} 552.5a29 35.5 0 1 0 58 0a29 35.5 0 1 0 -58 0Z`;
const stem = (x: number, r: number) => `M${x - r} 446a${r} ${r} 0 0 1 ${2 * r} 0V606.500a${r} ${r} 0 0 1 ${-2 * r} 0Z`;
/** One entry per letter. `parts` are filled separately, so overlaps never cut holes. */
export const LETTERS: string[][] = [
  ["M570 476.1C544.2 480 524.6 498.7 523.6 520.5C522.7 543.1 537.1 558 569.6 568.2C584.4 572.8 591.2 576.8 592.5 581.4C594.5 589.1 586 594.3 573.9 592.5C564.9 591.2 561.2 589.3 547.3 578.3C527.1 562.4 503.8 585.5 518.5 606.9C546 647.2 628.2 639 640.1 594.8C647.4 567.7 633.4 549.5 595 536C576.5 529.5 570.5 524.7 573.5 518.9C577.8 510.7 591.5 511.6 603.3 521C616.5 531.5 631 529.8 637.1 517.1C644.9 500.7 629.1 483.4 600.3 476.7C590 474.6 580 474.6 570 476.1Z"],
  [stem(677.5, 23.7), "M690 507C722 464 785.5 474 785.5 541V606a23.5 23.5 0 0 1 -47 0V552C738.5 512 701 513 701 552L690 570Z"],
  [ring(867)],
  [ring(1012.5)],
  [ring(1158, 70.3), stem(1205.5, 22.5)],
  [ring(1308)],
];

/** The logo as a standalone file, for images that can't use React components. */
export function logoSvg({ ink = BRAND.brown, box = LOGO_BOX, letters = true } = {}) {
  const line = (d: string, w: number) => `<path d="${d}" stroke="${ink}" stroke-width="${w}" stroke-linecap="round"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" fill="none"><path d="${LILAC}" fill="${BRAND.lilac}"/><path d="${ORANGE}" fill="${BRAND.orange}"/>${line(POLE, 47.5)}${RAYS.map((r) => line(r, 21.5)).join("")}${letters ? LETTERS.flat().map((d) => `<path d="${d}" fill="${ink}" fill-rule="evenodd"/>`).join("") : ""}</svg>`;
}

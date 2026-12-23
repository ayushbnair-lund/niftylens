// The scroll animation library. It loads after the page has drawn, because the words
// don't need it.
export async function loadGsap() {
  const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
  gsap.registerPlugin(ScrollTrigger);
  gsap.config({ nullTargetWarn: false }); // not every part has every kind of piece
  return { gsap, ScrollTrigger };
}

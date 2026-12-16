// Stand-in for canvas-confetti (not ported): the milestone test is the original's, the animation is dropped.
export const isMilestone = (streak: number): boolean => [7, 30, 100, 365].includes(streak);
export const celebrate = (): void => undefined;

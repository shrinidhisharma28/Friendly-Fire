// Supplement the hand-written bank with 120 exact, reproducible problems.
// Each family has distinct answers so reversing the prompts is unambiguous.
export function arithmeticSets() {
  const groups = Array.from({ length: 6 }, () => [] as string[][])
  for (let n = 1; n <= 20; n++) {
    const x = n + 10,
      m = n + 2
    groups[0].push([
      x + ' × ' + m,
      String(x * m),
      'Split the product into ' + x + ' × ' + n + ' plus ' + 2 * x + '.',
    ])
    groups[1].push([
      'Sum of integers from 1 through ' + x,
      String((x * (x + 1)) / 2),
      'Pair first and last terms. The sum is ' + x + ' × ' + (x + 1) + ' divided by 2.',
    ])
    groups[2].push([
      'Area of a square of side ' + x,
      String(x * x),
      'Area is side times side, or ' + x + '².',
    ])
    groups[3].push([
      'Perimeter of a rectangle with sides ' + x + ' and ' + n,
      String(2 * (x + n)),
      'Add both pairs of equal sides, giving 2 × ' + (x + n) + '.',
    ])
    groups[4].push([
      '25% of ' + 12 * x,
      String(3 * x),
      'A quarter of ' + 12 * x + ' is ' + 12 * x + ' divided by 4.',
    ])
    groups[5].push([
      'Solve for x if 3x + 7 = ' + (3 * x + 7),
      String(x),
      'Subtract 7 to get ' + 3 * x + ', then divide by 3.',
    ])
  }
  return groups
}
export const arithmetic = arithmeticSets()

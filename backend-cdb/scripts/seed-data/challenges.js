// scripts/seed-data/challenges.js
// Demo challenge catalogue for `npm run seed`. Every challenge carries a reference `solution`
// that the seed runs through the real sandbox before writing anything (the solution itself is
// never stored). Test inputs are JSON arrays of arguments; outputs are JSON values.

const t = (args, output, hidden = false) => ({ input: JSON.stringify(args), output: JSON.stringify(output), hidden });

export const CATEGORIES = [
  "Arrays",
  "Strings",
  "Math",
  "Hash Map",
  "Two Pointers",
  "Stack",
  "Recursion",
  "Sorting & Searching",
  "Dynamic Programming",
  "Bit Manipulation",
];

export const NEW_CHALLENGES = [
  {
    title: "Two Sum",
    functionName: "twoSum",
    difficulty: "Medium",
    category: "Hash Map",
    description: `Given an array of integers nums and an integer target, return the indices of the two numbers that add up to target.

Exactly one valid pair exists, and you may not use the same element twice. Return the smaller index first.

Example 1:
Input: nums = [2, 7, 11, 15], target = 9
Output: [0, 1]

Example 2:
Input: nums = [3, 2, 4], target = 6
Output: [1, 2]

Constraints:
2 ≤ nums.length ≤ 10⁴
-10⁹ ≤ nums[i] ≤ 10⁹`,
    testCases: [t([[2, 7, 11, 15], 9], [0, 1]), t([[3, 2, 4], 6], [1, 2]), t([[3, 3], 6], [0, 1], true), t([[-1, -2, -3, -4, -5], -8], [2, 4], true)],
    hints: ["A brute-force double loop works, but can you do it in one pass?", "Store each number's index in a Map and look up target - nums[i]."],
    solution: `function twoSum(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need), i];
    seen.set(nums[i], i);
  }
  return [];
}`,
  },
  {
    title: "Valid Parentheses",
    functionName: "isValidParentheses",
    difficulty: "Medium",
    category: "Stack",
    description: `Given a string s containing only the characters ( ) { } [ ], return true if the brackets are balanced.

A string is valid when every opening bracket is closed by the same type of bracket, in the correct order. An empty string is valid.

Example 1:
Input: s = "()[]{}"
Output: true

Example 2:
Input: s = "(]"
Output: false

Constraints:
0 ≤ s.length ≤ 10⁴`,
    testCases: [t(["()"], true), t(["()[]{}"], true), t(["(]"], false), t(["([)]"], false, true), t(["{[]}"], true, true), t([""], true, true)],
    hints: ["Push opening brackets onto a stack.", "On a closing bracket, the top of the stack must be its matching opener."],
    solution: `function isValidParentheses(s) {
  const pairs = { ")": "(", "]": "[", "}": "{" };
  const stack = [];
  for (const ch of s) {
    if (ch in pairs) {
      if (stack.pop() !== pairs[ch]) return false;
    } else {
      stack.push(ch);
    }
  }
  return stack.length === 0;
}`,
  },
  {
    title: "Merge Two Sorted Arrays",
    functionName: "mergeSorted",
    difficulty: "Easy",
    category: "Two Pointers",
    description: `Given two arrays a and b, each sorted in ascending order, return a single sorted array containing every element of both.

Example 1:
Input: a = [1, 3, 5], b = [2, 4, 6]
Output: [1, 2, 3, 4, 5, 6]

Example 2:
Input: a = [], b = [1]
Output: [1]

Constraints:
0 ≤ a.length, b.length ≤ 10⁴`,
    testCases: [t([[1, 3, 5], [2, 4, 6]], [1, 2, 3, 4, 5, 6]), t([[], [1]], [1]), t([[1, 1, 2], [1, 3]], [1, 1, 1, 2, 3], true)],
    hints: ["Walk both arrays with one pointer each and always take the smaller head."],
    solution: `function mergeSorted(a, b) {
  const out = [];
  let i = 0, j = 0;
  while (i < a.length && j < b.length) out.push(a[i] <= b[j] ? a[i++] : b[j++]);
  return out.concat(a.slice(i), b.slice(j));
}`,
  },
  {
    title: "Valid Anagram",
    functionName: "isAnagram",
    difficulty: "Easy",
    category: "Hash Map",
    description: `Given two lowercase strings a and b, return true if b is an anagram of a: it uses exactly the same letters, the same number of times.

Example 1:
Input: a = "listen", b = "silent"
Output: true

Example 2:
Input: a = "rat", b = "car"
Output: false`,
    testCases: [t(["listen", "silent"], true), t(["rat", "car"], false), t(["a", "ab"], false, true), t(["anagram", "nagaram"], true, true)],
    hints: ["Different lengths can never be anagrams.", "Count letters of one string, then subtract with the other."],
    solution: `function isAnagram(a, b) {
  if (a.length !== b.length) return false;
  const counts = {};
  for (const ch of a) counts[ch] = (counts[ch] || 0) + 1;
  for (const ch of b) {
    if (!counts[ch]) return false;
    counts[ch]--;
  }
  return true;
}`,
  },
  {
    title: "Maximum Subarray Sum",
    functionName: "maxSubarraySum",
    difficulty: "Medium",
    category: "Dynamic Programming",
    description: `Given an integer array nums, find the contiguous subarray (containing at least one number) with the largest sum, and return that sum.

Example 1:
Input: nums = [-2, 1, -3, 4, -1, 2, 1, -5, 4]
Output: 6
Explanation: [4, -1, 2, 1] has the largest sum, 6.

Example 2:
Input: nums = [1]
Output: 1

Constraints:
1 ≤ nums.length ≤ 10⁵`,
    testCases: [t([[-2, 1, -3, 4, -1, 2, 1, -5, 4]], 6), t([[1]], 1), t([[5, 4, -1, 7, 8]], 23, true), t([[-3, -1, -2]], -1, true)],
    hints: ["At each index, either extend the previous subarray or start fresh.", "This is Kadane's algorithm: track the best sum ending here and the best overall."],
    solution: `function maxSubarraySum(nums) {
  let best = nums[0], current = nums[0];
  for (let i = 1; i < nums.length; i++) {
    current = Math.max(nums[i], current + nums[i]);
    best = Math.max(best, current);
  }
  return best;
}`,
  },
  {
    title: "Climbing Stairs",
    functionName: "climbStairs",
    difficulty: "Easy",
    category: "Dynamic Programming",
    description: `You are climbing a staircase with n steps. Each time you can climb 1 or 2 steps. In how many distinct ways can you reach the top?

Example 1:
Input: n = 2
Output: 2
Explanation: 1 + 1, or 2.

Example 2:
Input: n = 3
Output: 3

Constraints:
1 ≤ n ≤ 45`,
    testCases: [t([2], 2), t([3], 3), t([5], 8, true), t([10], 89, true)],
    hints: ["The ways to reach step n = ways(n - 1) + ways(n - 2)."],
    solution: `function climbStairs(n) {
  let a = 1, b = 1;
  for (let i = 2; i <= n; i++) [a, b] = [b, a + b];
  return b;
}`,
  },
  {
    title: "Binary Search",
    functionName: "binarySearch",
    difficulty: "Easy",
    category: "Sorting & Searching",
    description: `Given a sorted array of distinct integers nums and a target, return the index of target, or -1 if it is not present.

Your solution should run in O(log n) time.

Example 1:
Input: nums = [-1, 0, 3, 5, 9, 12], target = 9
Output: 4

Example 2:
Input: nums = [-1, 0, 3, 5, 9, 12], target = 2
Output: -1`,
    testCases: [t([[-1, 0, 3, 5, 9, 12], 9], 4), t([[-1, 0, 3, 5, 9, 12], 2], -1), t([[5], 5], 0, true), t([[1, 3], 4], -1, true)],
    hints: ["Keep low and high bounds and compare against the middle element."],
    solution: `function binarySearch(nums, target) {
  let lo = 0, hi = nums.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (nums[mid] === target) return mid;
    if (nums[mid] < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}`,
  },
  {
    title: "Remove Duplicates",
    functionName: "removeDuplicates",
    difficulty: "Easy",
    category: "Arrays",
    description: `Given an array nums, return a new array with the duplicates removed, keeping the first occurrence of each value in its original order.

Example 1:
Input: nums = [1, 1, 2]
Output: [1, 2]

Example 2:
Input: nums = [0, 0, 1, 1, 1, 2, 2, 3, 3, 4]
Output: [0, 1, 2, 3, 4]`,
    testCases: [t([[1, 1, 2]], [1, 2]), t([[0, 0, 1, 1, 1, 2, 2, 3, 3, 4]], [0, 1, 2, 3, 4]), t([[]], [], true), t([[3, 1, 3, 2, 1]], [3, 1, 2], true)],
    hints: ["A Set remembers what you have already seen."],
    solution: `function removeDuplicates(nums) {
  return [...new Set(nums)];
}`,
  },
  {
    title: "FizzBuzz",
    functionName: "fizzBuzz",
    difficulty: "Easy",
    category: "Math",
    description: `Return an array of strings for the numbers 1 to n where:
multiples of 3 become "Fizz", multiples of 5 become "Buzz", multiples of both become "FizzBuzz", and every other number is written as itself.

Example 1:
Input: n = 5
Output: ["1", "2", "Fizz", "4", "Buzz"]`,
    testCases: [
      t([3], ["1", "2", "Fizz"]),
      t([5], ["1", "2", "Fizz", "4", "Buzz"]),
      t([15], ["1", "2", "Fizz", "4", "Buzz", "Fizz", "7", "8", "Fizz", "Buzz", "11", "Fizz", "13", "14", "FizzBuzz"], true),
    ],
    hints: ["Check the 15 case first, or build the string from both checks."],
    solution: `function fizzBuzz(n) {
  const out = [];
  for (let i = 1; i <= n; i++) {
    const s = (i % 3 === 0 ? "Fizz" : "") + (i % 5 === 0 ? "Buzz" : "");
    out.push(s || String(i));
  }
  return out;
}`,
  },
  {
    title: "Longest Common Prefix",
    functionName: "longestCommonPrefix",
    difficulty: "Easy",
    category: "Strings",
    description: `Given an array of strings, return the longest prefix shared by all of them, or an empty string if there is none.

Example 1:
Input: strs = ["flower", "flow", "flight"]
Output: "fl"

Example 2:
Input: strs = ["dog", "racecar", "car"]
Output: ""`,
    testCases: [t([["flower", "flow", "flight"]], "fl"), t([["dog", "racecar", "car"]], ""), t([["interspecies", "interstellar", "interstate"]], "inters", true), t([["alone"]], "alone", true)],
    hints: ["Start with the first string as the prefix and shorten it until every string starts with it."],
    solution: `function longestCommonPrefix(strs) {
  if (!strs.length) return "";
  let prefix = strs[0];
  for (const s of strs) while (!s.startsWith(prefix)) prefix = prefix.slice(0, -1);
  return prefix;
}`,
  },
  {
    title: "Rotate Array",
    functionName: "rotateArray",
    difficulty: "Medium",
    category: "Arrays",
    description: `Given an array nums, rotate it to the right by k steps and return the result. k may be larger than the array's length.

Example 1:
Input: nums = [1, 2, 3, 4, 5, 6, 7], k = 3
Output: [5, 6, 7, 1, 2, 3, 4]

Example 2:
Input: nums = [-1, -100, 3, 99], k = 2
Output: [3, 99, -1, -100]`,
    testCases: [t([[1, 2, 3, 4, 5, 6, 7], 3], [5, 6, 7, 1, 2, 3, 4]), t([[-1, -100, 3, 99], 2], [3, 99, -1, -100]), t([[1, 2], 5], [2, 1], true), t([[], 3], [], true)],
    hints: ["Rotating by k is the same as rotating by k % n."],
    solution: `function rotateArray(nums, k) {
  const n = nums.length;
  if (n === 0) return [];
  const s = k % n;
  return [...nums.slice(n - s), ...nums.slice(0, n - s)];
}`,
  },
  {
    title: "Count Set Bits",
    functionName: "countBits",
    difficulty: "Easy",
    category: "Bit Manipulation",
    description: `Given a non-negative integer n, return how many 1 bits it has in binary.

Example 1:
Input: n = 11
Output: 3
Explanation: 11 is 1011 in binary.

Example 2:
Input: n = 128
Output: 1`,
    testCases: [t([11], 3), t([128], 1), t([0], 0, true), t([255], 8, true)],
    hints: ["n & (n - 1) clears the lowest set bit."],
    solution: `function countBits(n) {
  let count = 0;
  while (n > 0) {
    n &= n - 1;
    count++;
  }
  return count;
}`,
  },
  {
    title: "Power of Two",
    functionName: "isPowerOfTwo",
    difficulty: "Easy",
    category: "Bit Manipulation",
    description: `Given an integer n, return true if it is a power of two.

Example 1:
Input: n = 16
Output: true

Example 2:
Input: n = 3
Output: false`,
    testCases: [t([1], true), t([16], true), t([3], false), t([0], false, true), t([-8], false, true)],
    hints: ["A power of two has exactly one bit set."],
    solution: `function isPowerOfTwo(n) {
  return n > 0 && (n & (n - 1)) === 0;
}`,
  },
  {
    title: "Single Number",
    functionName: "singleNumber",
    difficulty: "Easy",
    category: "Bit Manipulation",
    description: `Every element of nums appears twice except for one. Find the one that appears once.

Try to use constant extra space.

Example 1:
Input: nums = [4, 1, 2, 1, 2]
Output: 4`,
    testCases: [t([[2, 2, 1]], 1), t([[4, 1, 2, 1, 2]], 4), t([[7]], 7, true)],
    hints: ["x ^ x = 0 and x ^ 0 = x."],
    solution: `function singleNumber(nums) {
  return nums.reduce((acc, n) => acc ^ n, 0);
}`,
  },
  {
    title: "Group Anagrams",
    functionName: "groupAnagrams",
    difficulty: "Medium",
    category: "Hash Map",
    description: `Group the strings that are anagrams of each other.

Return the groups with each group's words sorted alphabetically, and the groups ordered by their first word.

Example 1:
Input: strs = ["eat", "tea", "tan", "ate", "nat", "bat"]
Output: [["ate", "eat", "tea"], ["bat"], ["nat", "tan"]]`,
    testCases: [
      t([["eat", "tea", "tan", "ate", "nat", "bat"]], [["ate", "eat", "tea"], ["bat"], ["nat", "tan"]]),
      t([[""]], [[""]]),
      t([["a"]], [["a"]], true),
      t([["abc", "bca", "xyz", "cab", "zyx"]], [["abc", "bca", "cab"], ["xyz", "zyx"]], true),
    ],
    hints: ["Two words are anagrams when their sorted letters are equal: use that as a Map key."],
    solution: `function groupAnagrams(strs) {
  const groups = new Map();
  for (const s of strs) {
    const key = [...s].sort().join("");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(s);
  }
  return [...groups.values()].map((g) => g.sort()).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}`,
  },
  {
    title: "Longest Substring Without Repeats",
    functionName: "lengthOfLongestSubstring",
    difficulty: "Medium",
    category: "Two Pointers",
    description: `Given a string s, return the length of the longest substring that has no repeating characters.

Example 1:
Input: s = "abcabcbb"
Output: 3
Explanation: "abc".

Example 2:
Input: s = "bbbbb"
Output: 1

Constraints:
0 ≤ s.length ≤ 5 × 10⁴`,
    testCases: [t(["abcabcbb"], 3), t(["bbbbb"], 1), t(["pwwkew"], 3, true), t([""], 0, true), t(["dvdf"], 3, true)],
    hints: ["Use a sliding window and remember the last index of every character."],
    solution: `function lengthOfLongestSubstring(s) {
  const last = new Map();
  let start = 0, best = 0;
  for (let i = 0; i < s.length; i++) {
    if (last.has(s[i]) && last.get(s[i]) >= start) start = last.get(s[i]) + 1;
    last.set(s[i], i);
    best = Math.max(best, i - start + 1);
  }
  return best;
}`,
  },
  {
    title: "Reverse Words",
    functionName: "reverseWords",
    difficulty: "Easy",
    category: "Strings",
    description: `Given a sentence s, return its words in reverse order, separated by single spaces, with no leading or trailing spaces.

Example 1:
Input: s = "the sky is blue"
Output: "blue is sky the"

Example 2:
Input: s = "  hello world  "
Output: "world hello"`,
    testCases: [t(["the sky is blue"], "blue is sky the"), t(["  hello world  "], "world hello"), t(["a good   example"], "example good a", true)],
    hints: ["Trim, split on runs of whitespace, reverse, join."],
    solution: `function reverseWords(s) {
  return s.trim().split(/\\s+/).reverse().join(" ");
}`,
  },
  {
    title: "Transpose Matrix",
    functionName: "transpose",
    difficulty: "Easy",
    category: "Arrays",
    description: `Return the transpose of a matrix: its rows become columns.

Example 1:
Input: matrix = [[1, 2, 3], [4, 5, 6], [7, 8, 9]]
Output: [[1, 4, 7], [2, 5, 8], [3, 6, 9]]

Example 2:
Input: matrix = [[1, 2, 3], [4, 5, 6]]
Output: [[1, 4], [2, 5], [3, 6]]`,
    testCases: [
      t([[[1, 2, 3], [4, 5, 6], [7, 8, 9]]], [[1, 4, 7], [2, 5, 8], [3, 6, 9]]),
      t([[[1, 2, 3], [4, 5, 6]]], [[1, 4], [2, 5], [3, 6]]),
      t([[[1]]], [[1]], true),
    ],
    hints: ["Element [r][c] moves to [c][r]."],
    solution: `function transpose(matrix) {
  return matrix[0].map((_, c) => matrix.map((row) => row[c]));
}`,
  },
  {
    title: "Coin Change",
    functionName: "coinChange",
    difficulty: "Hard",
    category: "Dynamic Programming",
    description: `Given coin denominations and an amount, return the fewest coins needed to make up that amount, or -1 if it cannot be made. You have an unlimited supply of each coin.

Example 1:
Input: coins = [1, 2, 5], amount = 11
Output: 3
Explanation: 5 + 5 + 1.

Example 2:
Input: coins = [2], amount = 3
Output: -1

Constraints:
1 ≤ coins.length ≤ 12
0 ≤ amount ≤ 10⁴`,
    testCases: [t([[1, 2, 5], 11], 3), t([[2], 3], -1), t([[1], 0], 0, true), t([[186, 419, 83, 408], 6249], 20, true)],
    hints: ["Greedy fails for some coin sets.", "dp[x] = 1 + min(dp[x - coin]) over every coin."],
    solution: `function coinChange(coins, amount) {
  const dp = new Array(amount + 1).fill(Infinity);
  dp[0] = 0;
  for (let x = 1; x <= amount; x++) {
    for (const c of coins) if (c <= x && dp[x - c] + 1 < dp[x]) dp[x] = dp[x - c] + 1;
  }
  return dp[amount] === Infinity ? -1 : dp[amount];
}`,
    timeLimit: 3,
  },
  {
    title: "Longest Increasing Subsequence",
    functionName: "lengthOfLIS",
    difficulty: "Hard",
    category: "Dynamic Programming",
    description: `Given an integer array nums, return the length of its longest strictly increasing subsequence.

A subsequence keeps the original order but may skip elements.

Example 1:
Input: nums = [10, 9, 2, 5, 3, 7, 101, 18]
Output: 4
Explanation: [2, 3, 7, 101].

Constraints:
1 ≤ nums.length ≤ 2500`,
    testCases: [t([[10, 9, 2, 5, 3, 7, 101, 18]], 4), t([[0, 1, 0, 3, 2, 3]], 4), t([[7, 7, 7, 7]], 1, true)],
    hints: ["O(n²): dp[i] = 1 + max(dp[j]) for j < i with nums[j] < nums[i].", "O(n log n): keep the smallest tail of every length and binary-search it."],
    solution: `function lengthOfLIS(nums) {
  const tails = [];
  for (const n of nums) {
    let lo = 0, hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (tails[mid] < n) lo = mid + 1;
      else hi = mid;
    }
    tails[lo] = n;
  }
  return tails.length;
}`,
    timeLimit: 3,
  },
  {
    title: "Trapping Rain Water",
    functionName: "trap",
    difficulty: "Hard",
    category: "Two Pointers",
    description: `Given n non-negative integers representing an elevation map where each bar has width 1, compute how much rain water it can trap.

Example 1:
Input: height = [0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1]
Output: 6

Example 2:
Input: height = [4, 2, 0, 3, 2, 5]
Output: 9`,
    testCases: [t([[0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1]], 6), t([[4, 2, 0, 3, 2, 5]], 9), t([[]], 0, true), t([[3, 0, 3]], 3, true)],
    hints: ["Water above a bar = min(highest bar to its left, highest to its right) - its height.", "Two pointers moving inward avoid the extra arrays."],
    solution: `function trap(height) {
  let l = 0, r = height.length - 1, leftMax = 0, rightMax = 0, water = 0;
  while (l < r) {
    if (height[l] < height[r]) {
      leftMax = Math.max(leftMax, height[l]);
      water += leftMax - height[l++];
    } else {
      rightMax = Math.max(rightMax, height[r]);
      water += rightMax - height[r--];
    }
  }
  return water;
}`,
    timeLimit: 3,
  },
  {
    title: "Generate Permutations",
    functionName: "permutations",
    difficulty: "Medium",
    category: "Recursion",
    description: `Given an array of distinct integers, return every permutation, in lexicographic order.

Example 1:
Input: nums = [1, 2, 3]
Output: [[1, 2, 3], [1, 3, 2], [2, 1, 3], [2, 3, 1], [3, 1, 2], [3, 2, 1]]`,
    testCases: [
      t([[1, 2, 3]], [[1, 2, 3], [1, 3, 2], [2, 1, 3], [2, 3, 1], [3, 1, 2], [3, 2, 1]]),
      t([[0, 1]], [[0, 1], [1, 0]]),
      t([[1]], [[1]], true),
    ],
    hints: ["Sort first, then pick each unused number in order and recurse."],
    solution: `function permutations(nums) {
  const sorted = [...nums].sort((a, b) => a - b);
  const out = [];
  const used = new Array(sorted.length).fill(false);
  const path = [];
  const walk = () => {
    if (path.length === sorted.length) return out.push([...path]);
    for (let i = 0; i < sorted.length; i++) {
      if (used[i]) continue;
      used[i] = true;
      path.push(sorted[i]);
      walk();
      path.pop();
      used[i] = false;
    }
  };
  walk();
  return out;
}`,
  },
  {
    title: "Flatten Nested Array",
    functionName: "flatten",
    difficulty: "Medium",
    category: "Recursion",
    description: `Given an array that may contain nested arrays at any depth, return a single flat array of all the values, in order.

Example 1:
Input: arr = [1, [2, [3, [4]], 5]]
Output: [1, 2, 3, 4, 5]`,
    testCases: [t([[1, [2, [3, [4]], 5]]], [1, 2, 3, 4, 5]), t([[]], []), t([[[[["deep"]]], "x"]], ["deep", "x"], true)],
    hints: ["Recurse into every element that is itself an array."],
    solution: `function flatten(arr) {
  const out = [];
  for (const item of arr) {
    if (Array.isArray(item)) out.push(...flatten(item));
    else out.push(item);
  }
  return out;
}`,
  },
  {
    title: "Sort Colors",
    functionName: "sortColors",
    difficulty: "Medium",
    category: "Sorting & Searching",
    description: `nums contains only 0s, 1s and 2s (red, white and blue). Return it sorted, ideally in a single pass and without a library sort.

Example 1:
Input: nums = [2, 0, 2, 1, 1, 0]
Output: [0, 0, 1, 1, 2, 2]`,
    testCases: [t([[2, 0, 2, 1, 1, 0]], [0, 0, 1, 1, 2, 2]), t([[2, 0, 1]], [0, 1, 2]), t([[0]], [0], true)],
    hints: ["Dutch national flag: keep low, mid and high pointers."],
    solution: `function sortColors(nums) {
  const a = [...nums];
  let lo = 0, mid = 0, hi = a.length - 1;
  while (mid <= hi) {
    if (a[mid] === 0) [a[lo++], a[mid++]] = [a[mid], a[lo]];
    else if (a[mid] === 1) mid++;
    else [a[mid], a[hi--]] = [a[hi], a[mid]];
  }
  return a;
}`,
  },
  {
    title: "Roman to Integer",
    functionName: "romanToInt",
    difficulty: "Easy",
    category: "Math",
    description: `Convert a Roman numeral to an integer.

I = 1, V = 5, X = 10, L = 50, C = 100, D = 500, M = 1000. A smaller numeral before a larger one is subtracted (IV = 4, IX = 9, CM = 900).

Example 1:
Input: s = "LVIII"
Output: 58

Example 2:
Input: s = "MCMXCIV"
Output: 1994`,
    testCases: [t(["III"], 3), t(["LVIII"], 58), t(["MCMXCIV"], 1994, true), t(["IV"], 4, true)],
    hints: ["If a value is smaller than the next one, subtract it instead of adding it."],
    solution: `function romanToInt(s) {
  const v = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let total = 0;
  for (let i = 0; i < s.length; i++) total += v[s[i]] < (v[s[i + 1]] || 0) ? -v[s[i]] : v[s[i]];
  return total;
}`,
  },
  {
    title: "Kth Largest Element",
    functionName: "kthLargest",
    difficulty: "Medium",
    category: "Sorting & Searching",
    description: `Return the kth largest element of nums (in sorted order, not the kth distinct value).

Example 1:
Input: nums = [3, 2, 1, 5, 6, 4], k = 2
Output: 5`,
    testCases: [t([[3, 2, 1, 5, 6, 4], 2], 5), t([[1], 1], 1), t([[3, 2, 3, 1, 2, 4, 5, 5, 6], 4], 4, true)],
    hints: ["Sorting works in O(n log n); a min-heap of size k or quickselect is faster."],
    solution: `function kthLargest(nums, k) {
  return [...nums].sort((a, b) => b - a)[k - 1];
}`,
  },
  {
    title: "Daily Temperatures",
    functionName: "dailyTemperatures",
    difficulty: "Medium",
    category: "Stack",
    description: `Given daily temperatures, return for each day how many days you have to wait for a warmer temperature, or 0 if none comes.

Example 1:
Input: temps = [73, 74, 75, 71, 69, 72, 76, 73]
Output: [1, 1, 4, 2, 1, 1, 0, 0]`,
    testCases: [t([[73, 74, 75, 71, 69, 72, 76, 73]], [1, 1, 4, 2, 1, 1, 0, 0]), t([[30, 40, 50, 60]], [1, 1, 1, 0]), t([[30, 60, 90]], [1, 1, 0], true)],
    hints: ["Keep a stack of days still waiting for a warmer one."],
    solution: `function dailyTemperatures(temps) {
  const answer = new Array(temps.length).fill(0);
  const stack = [];
  temps.forEach((temp, i) => {
    while (stack.length && temps[stack[stack.length - 1]] < temp) {
      const j = stack.pop();
      answer[j] = i - j;
    }
    stack.push(i);
  });
  return answer;
}`,
  },
  {
    title: "Edit Distance",
    functionName: "minDistance",
    difficulty: "Hard",
    category: "Dynamic Programming",
    description: `Return the minimum number of single-character insertions, deletions or replacements needed to turn word a into word b.

Example 1:
Input: a = "horse", b = "ros"
Output: 3

Example 2:
Input: a = "intention", b = "execution"
Output: 5`,
    testCases: [t(["horse", "ros"], 3), t(["intention", "execution"], 5), t(["", ""], 0, true), t(["abc", ""], 3, true)],
    hints: ["dp[i][j] = edit distance between the first i letters of a and the first j letters of b."],
    solution: `function minDistance(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] : 1 + Math.min(dp[i - 1][j - 1], dp[i - 1][j], dp[i][j - 1]);
    }
  }
  return dp[a.length][b.length];
}`,
    timeLimit: 3,
  },
];

/**
 * The 16 challenges already in the database get a difficulty, category and hints ONLY where
 * those fields are missing (nothing existing is overwritten). Solutions are used for the
 * demo submissions' code; they are validated against the stored tests and skipped if not.
 */
export const EXISTING_CHALLENGES = {
  "Sum of Two Numbers": { difficulty: "Easy", category: "Math", hints: ["The + operator is enough."], solution: "const sum = (a, b) => a + b;" },
  "Count Vowels": {
    difficulty: "Easy",
    category: "Strings",
    hints: ["Lower-case the string first, then test each letter against 'aeiou'."],
    solution: "function countVowels(s) {\n  return (s.toLowerCase().match(/[aeiou]/g) || []).length;\n}",
  },
  "Second Largest Number": {
    difficulty: "Easy",
    category: "Arrays",
    hints: ["Track the largest and second largest values in one pass."],
    solution:
      "function secondLargest(nums) {\n  const unique = [...new Set(nums)].sort((a, b) => b - a);\n  return unique.length > 1 ? unique[1] : null;\n}",
  },
  "Nth Fibonacci Number": {
    difficulty: "Easy",
    category: "Recursion",
    hints: ["Plain recursion repeats work; iterate with two variables instead."],
    solution: "function nthFibonacci(n) {\n  let a = 0, b = 1;\n  for (let i = 0; i < n; i++) [a, b] = [b, a + b];\n  return a;\n}",
  },
  "Valid Palindrome": {
    difficulty: "Easy",
    category: "Two Pointers",
    hints: ["Strip everything that is not a letter or digit, lower-case it, then compare from both ends."],
    solution:
      "function isPalindrome(s) {\n  const clean = s.toLowerCase().replace(/[^a-z0-9]/g, '');\n  return clean === [...clean].reverse().join('');\n}",
  },
  "Check Prime Number": {
    difficulty: "Easy",
    category: "Math",
    hints: ["You only need to test divisors up to √n."],
    solution:
      "function isPrime(n) {\n  if (n < 2) return false;\n  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;\n  return true;\n}",
  },
  "Dummy Challenge": { difficulty: "Easy", category: "Math", hints: [], solution: "const add = (a, b) => a + b;" },
  "Find Maximum": {
    difficulty: "Easy",
    category: "Arrays",
    hints: ["Math.max accepts spread arguments."],
    solution: "const findMax = (nums) => Math.max(...nums);",
  },
  "Sum of Array": {
    difficulty: "Easy",
    category: "Arrays",
    hints: ["reduce with a starting value of 0."],
    solution: "const sumArray = (nums) => nums.reduce((a, b) => a + b, 0);",
  },
  "Find Missing Number": {
    difficulty: "Medium",
    category: "Math",
    hints: ["The sum of 1..N is N(N+1)/2."],
    solution: "function findMissingNumber(nums) {\n  const n = nums.length + 1;\n  return (n * (n + 1)) / 2 - nums.reduce((a, b) => a + b, 0);\n}",
  },
  "Check Prime": {
    difficulty: "Easy",
    category: "Math",
    hints: ["1 is not prime."],
    solution:
      "function isPrime(n) {\n  if (n < 2) return false;\n  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;\n  return true;\n}",
  },
  "Reverse String": {
    difficulty: "Easy",
    category: "Strings",
    hints: ["Spread into an array, reverse, join."],
    solution: "const reverseString = (s) => [...s].reverse().join('');",
  },
  "Area of Circle": { difficulty: "Easy", category: "Math", hints: ["Use Math.PI."], solution: "const areaOfCircle = (r) => Math.PI * r * r;" },
  "First Character": { difficulty: "Easy", category: "Strings", hints: [], solution: "const firstChar = (s) => s[0];" },
  "Check Even or Odd": {
    difficulty: "Easy",
    category: "Math",
    hints: ["The % operator gives the remainder."],
    solution: "const checkEvenOdd = (n) => (n % 2 === 0 ? 'Even' : 'Odd');",
  },
  "First Non-Repeating Character": {
    difficulty: "Medium",
    category: "Hash Map",
    hints: ["Count every character first, then scan again for the first count of 1."],
    solution:
      "function firstNonRepeatingChar(s) {\n  const counts = {};\n  for (const ch of s) counts[ch] = (counts[ch] || 0) + 1;\n  for (const ch of s) if (counts[ch] === 1) return ch;\n  return null;\n}",
  },
};

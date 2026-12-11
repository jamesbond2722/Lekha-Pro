// path: tests/phonetic.test.ts
import { describe, it, expect } from 'vitest';
import { phoneticEqual, phoneticKey } from '../src/entities/phonetic';

const MUST_MATCH: [string, string][] = [
  ['Ramesh', 'Ramesh'], ['Ramesh', 'Ramesh Kumar'],
  ['Sri Ganesh Traders', 'Shri Ganesh Traders'],
  ['Mohammed Ali', 'Md Ali'], ['Mohamed', 'Mohammed'],
  ['Vijay', 'Wijay'], ['Lakshmi', 'Laxmi'],
  ['Rama', 'Ram'], ['Pooja', 'Puja'], ['Sita', 'Seetha'],
  ['Ram Kumar', 'Ramkumar'], ['Sharma Ji', 'Sharmaji'],
  ['Sunita', 'Suneeta'], ['Vikram', 'Bikram'],
  ['Anil Traders', 'Anil Trading'],
  ['Gopal Enterprises', 'Gopal Enterprise'],
  ['Ganesh & Sons', 'Ganesh and Sons'],
  ['Krishna', 'Krsna'], ['Gita', 'Geeta'],
  ['Naveen', 'Navin'], ['Ravi', 'Ravee'],
  ['Abhishek', 'Abishek'], ['Anand', 'Ananth'],
  ['Deepak', 'Dipak'], ['Prakash', 'Prakas'],
  ['Narasimha', 'Narasimhan'], ['Achyut', 'Achyuta'],
  ['Bharat', 'Bharath'], ['Karthik', 'Kartik'],
  ['Ashok', 'Asok'], ['Sanjay', 'Sanjai'],
];

const MUST_NOT_MATCH: [string, string][] = [
  ['Ramesh', 'Suresh'], ['Anil', 'Sunil'], ['Ravi', 'Rani'],
  ['Mohan', 'Manoj'], ['Krishna', 'Krishnan'],
  ['Sharma Traders', 'Sharma Transport'], ['Agarwal', 'Agrawal Stores'],
  ['Gopal', 'Gopala Rao'], ['Vijaya', 'Vijay'],
  ['Meena', 'Mina'], ['Sudha', 'Sudhir'],
  ['Vinay', 'Vinod'], ['Arun', 'Arjun'],
  ['Naresh', 'Narayan'], ['Prakash', 'Prakashan'],
  ['Santosh', 'Santoshi'], ['Kamal', 'Kamala'],
  ['Kumar', 'Kumari'], ['Ashok Kumar', 'Ashok Kumar Singh'],
  ['Suresh', 'Suresh Babu'], ['Anita', 'Anitha Stores'],
];

describe('V3 phonetic', () => {
  for (const [a, b] of MUST_MATCH) {
    it(`matches "${a}" and "${b}"`, () => {
      expect(phoneticEqual(a, b)).toBe(true);
    });
  }
  for (const [a, b] of MUST_NOT_MATCH) {
    it(`does NOT match "${a}" and "${b}"`, () => {
      expect(phoneticEqual(a, b)).toBe(false);
    });
  }
  it('phoneticKey never throws on empty input', () => {
    expect(() => phoneticKey('')).not.toThrow();
  });
});

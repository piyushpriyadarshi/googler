import { input } from "#utils/fio.js"


/**
 * @problem Maximum Subarray
 * @link https://leetcode.com/problems/maximum-subarray/
 * @date 2025-03-14
 * @topic Arrays
 * @difficulty Medium
 * @time O(n)
 * @space O(n)
 * @stuck Kdane Algorithms
 * @edge handle negative numbers
 * @constraints 1 ≤ nums.length ≤ 10^5 | -10^4 ≤ nums[i] ≤ 10^4
 * @intuition use kadane algo to do this in one pass
 * @solved true
 * @revised 2025-03-06, 2025-03-10
 */


const maxSubArraySum=(arr)=>{

    let max=Number.MIN_VALUE;

    for (let i = 0; i < arr.length; i++) {
        let sum=0;
        for (let j = i; j < arr.length; j++) {
            sum+=arr[j];
            max=Math.max(sum,max)
        }
    }
    return max;
}

const maxSubArraySumOpt(arr)=>{

}

// input.nums(0)
// console.log(input.nums(0))

const max=maxSubArraySum(input.nums(0))
console.log(max);

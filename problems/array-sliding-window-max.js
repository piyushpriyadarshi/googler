import { Deque } from '@/ds/index.js';

const input = '';
process.stdin.on('data', c => input += c);
process.stdin.on('end', () => {
  const lines = input.trim().split('\n');
  const [n, k] = lines[0].split(' ').map(Number);
  const arr = lines[1].split(' ').map(Number);
  
  const result = maxSlidingWindow(arr, k);
  console.log(result.join(' '));
});

function maxSlidingWindow(nums, k) {
  const deque = new Deque();
  const res = [];
  
  for (let i = 0; i < nums.length; i++) {
    while (!deque.isEmpty() && deque.front() <= i - k) deque.shift();
    while (!deque.isEmpty() && nums[deque.back()] <= nums[i]) deque.pop();
    deque.push(i);
    if (i >= k - 1) res.push(nums[deque.front()]);
  }
  
  return res;
}

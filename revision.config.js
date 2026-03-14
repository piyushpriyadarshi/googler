export default {
  include: [
    'ds',
    'problems', 
    'patterns',
    'algo',
    'designs',
    'prototypes',
  ],
  
  exclude: [
    'node_modules',
    '.git',
    'scripts',
    'tests',
    'utils',
  ],
  
  repoUrl: 'https://github.com/YOUR_USERNAME/googler/blob/main',
  
  spacedRepetition: {
    enabled: true,
    intervals: [1, 3, 7, 14, 30, 60],
  },
  
  output: {
    perFolder: true,
    masterIndex: true,
    masterFileName: 'REVISION.md',
  },
};

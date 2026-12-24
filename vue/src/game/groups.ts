const nations = [
  { name: 'Русь', color: '#ffd376' },
  { name: 'Византия', color: '#b08cff' },
  { name: 'Орда', color: '#e8736b' },
  { name: 'Викинги', color: '#6fc3e8' },
  { name: 'Армяне', color: '#00ffff' },
]

export const nationCount = nations.length
export const groupColor = (group: number) => nations[group - 1].color
export const groupName = (group: number) => nations[group - 1].name

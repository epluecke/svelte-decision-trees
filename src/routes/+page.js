import Dataset from './dataset.svelte';

export const load = async ({ data }) => {
  console.log('load function called in page.js');
  return {
    ...data,
    Component: Dataset
  };
}
import Dataset from '$lib/components/Dataset.svelte';

export const load = async ({ data }) => {
  console.log('load function called in page.js');
  return {
    ...data,
    Component: Dataset
  };
}
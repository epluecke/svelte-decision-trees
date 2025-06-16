import CategoricalAttributePlot from '$lib/components/CategoricalAttributePlot.svelte';
import NumericalAttributePlot from '$lib/components/NumericalAttributePlot.svelte';

export const load = async ({ data }) => {
  console.log('load function called in page.js');
  return {
    ...data,
    CategoricalAttributePlot,
    NumericalAttributePlot
  };
}
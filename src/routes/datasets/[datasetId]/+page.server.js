import { error } from '@sveltejs/kit';

export const load = async ({ fetch, params, parent, url, route }) => {
  console.log({params, url, route: route.id});
  const { datasetId } = params;

  const validIds = ["tennis-mixed", "iris"];
  if ( !validIds.includes(datasetId) ) {
    throw error(404, 'Dataset not found');
  }

  const response = await fetch(`http://localhost:4000/datasets/${datasetId}`);
  const dataset = await response.json();
  return {
    dataset
  };
}
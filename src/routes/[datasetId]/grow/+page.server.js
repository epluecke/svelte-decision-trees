/* Load function for the hierarchical tree data and properties file 
 * (bundled as object "dataset"). 
 */
import { error } from '@sveltejs/kit';

export const load = async ({ fetch, params, parent, url, route }) => {
  console.log({params, url, route: route.id});
  const { datasetId } = params;

  const highestId = 4;
  if ( Number(datasetId) > highestId ) {
    throw error(404, `Dataset not found: ${datasetId} is not a valid id` );
  }

  const response = await fetch(`http://localhost:4000/datasets/${datasetId}`);
  const dataset = await response.json();
  return {
    title: dataset.title,
    properties: dataset.properties,
    hierarchy: dataset.hierarchy,
    trainingSet: dataset.trainingSet,
    testSet: dataset.testSet
  };
}
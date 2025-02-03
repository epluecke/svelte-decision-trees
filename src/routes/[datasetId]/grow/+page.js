import Papa from 'papaparse';
import { base } from '$app/paths';

export const load = async ({ fetch }) => {
  const responseData = await fetch(base + '/tennis/data.csv');
  let csvData = await responseData.text();
  let parsedCSVData = Papa.parse(csvData);

  const responseP = await fetch(base + '/tennis/properties.json');
  const properties = await responseP.json();

  return { 
    data: parsedCSVData.data,
    properties: properties 
  }
}
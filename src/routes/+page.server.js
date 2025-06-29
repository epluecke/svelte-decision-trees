export const load = async ({ fetch }) => {
  console.log('Load function called in page.server.js');
  const title = "Available Datasets";
  const response = await fetch("http://localhost:4000/datasets");
  const datasets = await response.json();
  return {
    title,
    datasets
  };
}
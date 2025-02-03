<!--JavaScript-->
<script>

  /* This whole parsing stuff is not really needed here, 
   * but it will be useful in the actual visualisation, 
   * or rather when we apply the CART algorithm to the 
   * raw data 
   */
  import Papa from 'papaparse';
	import { parse } from 'svelte/compiler';
  
  let { data } = $props();
  const { dataset } = data;
  const parsedCSV = Papa.parse(dataset.csv, {
	    delimiter: ",",
      newline: "\n",
      header: true}
    );

  console.log(parsedCSV.data);
  
</script>

<!--HTML-->
<p>{dataset.csv}</p>



<style>

  p {
    white-space: pre-wrap;
  }

</style>
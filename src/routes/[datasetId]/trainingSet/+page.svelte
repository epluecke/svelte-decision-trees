<!--JavaScript-->
<script>

  import Papa from 'papaparse'; // library for parsing CSV data 

  let { data } = $props(); 
  const { title, trainingSet } = data;

  // parsedCSV.data: an array of objects, each of which corresponds to one row in the CSV file of training data
  const parsedCSV = Papa.parse(trainingSet, {
	    delimiter: ",",
      newline: "\n",
      header: false,
      dynamicTyping: true
    }
  );  

  const header = parsedCSV.data[0];
  const body = parsedCSV.data.slice(1);  
  
</script>

<!-- Table containing the raw data -->
<div class="flex-item"> 
  <table>
    <caption>{title} – Training Data</caption>
    <thead>
      <tr>
        <th></th>
        {#each header as columnHeading}
          <th>{columnHeading}</th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each body as row, i }
        <tr>
          <td style="font-weight: 500;">
            { i }
          </td>
          {#each row as datum}
            <td>
              { datum }
            </td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<!-- CSS -->
<style>

  * {
    font-family: Ubuntu, Helvetica, Arial, sans-serif;
    /* font-family: Arial, Helvetica, sans-serif; */
  }

  .flex-item {
    flex: 1;
    /* border: solid 1px black; */
    margin: 0px;
  }
  
  table, th, td {
		border: 1px solid;
		border-collapse: collapse;
		margin: 0px 4px;
	}

  caption {
    margin: 10px;
    font-size: 16pt;
    font-weight: 600;
  }

  th, td {
		padding: 3px 6px;
    font-size: 12pt;
	}

  th {
    font-weight: 500;
  }

  td {
    font-weight: 300;
  }
  
</style>
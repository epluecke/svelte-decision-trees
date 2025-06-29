<script>
  let { data } = $props();
  const { title, datasets, Component } = data;
</script>

<div class="flex-column">
  
  <div class="flex-item header">
    <h1>{title}</h1>
    <p>Choose a dataset and click the respective link to grow a decision tree or display the raw data. </p>
  </div>

  <div class="flex-row">  
    {#each datasets as dataset}
      <div class="flex-item  body-element">
        <Component {dataset}/>
      </div>
    {/each}
  </div>

</div>



<style>

  * {
    font-family: Ubuntu, Helvetica, Arial, sans-serif;
    /* font-family: Arial, Helvetica, sans-serif; */
  }

  h1 {
    font-size: 28pt;  
    margin-bottom: 20px;  
  }

  p {
    margin-bottom: 10px; 
  }

  .header {
    padding: 0px 0px 20px 25px;
    margin: 20px 20px 10px 20px;
    background-color: whitesmoke;
    border-radius: 15px;
  }

  .body-element {
    padding: 20px 20px 20px 25px;
    margin: 0px 20px 0px 0px;
    background-color: whitesmoke;
    border-radius: 15px;
  }

  .flex-column {
    margin: 0px;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;

    & > .flex-item {
        overflow-y: auto;
        overflow-x: hidden;
    }
  }

  .flex-row {
    margin: 10px 0px 20px 20px;
    padding: 0;
    display: flex;
    flex-direction: row;
    box-sizing: border-box;
  }

  .flex-item {
    flex: 1;
  }

  

</style>
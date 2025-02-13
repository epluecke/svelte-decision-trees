<!--JavaScript-->
<script>
  import * as visTools from '$lib/visToolbox.svelte.js'; // zoom and tooltips
  import { computeShiftedLinks } from '$lib/linkShifting.js';
  import { CART } from './CARTstep.js';
  // library for parsing CSV data 
  import Papa from 'papaparse';
	// import { parse } from 'svelte/compiler';
  
  let { data } = $props();
  const { title, properties, hierarchy, csv } = data;
  // parsedCSV.data: an array of objects, each of which corresponds to one row in the CSV file
  const parsedCSV = Papa.parse(csv, {
	    delimiter: ",",
      newline: "\n",
      header: true}
    );

  // console.log(parsedCSV.data);
  // console.log(title);
  // console.log(properties);

  // Building the root node via CART call (and prep work):
  // Return value: [nodeId, root], where nodeId is the next free node id
  const [nodeId, root] = CART(parsedCSV.data, properties.features, properties.target, properties.targetValues, 0)

  console.log(nodeId);
  console.log(root);


  
</script>


<!-- HTML -->
<div class="flex-column" style="width: 100%; height: 100%;">

  <!-- Title and Nav Bar -->
  <div class="flex-row">
    <h1 style="margin: 0;">{ title }</h1>
    <div class="flex-item">
      <p> next free node id: { nodeId } </p>
    </div>

    <nav>
      <a href="/">back</a>
    </nav>    
  </div>

  <!-- Tree Vis -->
  <div class="flex-row flex-item">
    
    <svg id="tree-svg" class="flex-item" viewBox="-500 -100 1000 1000">
      <g use:visTools.initPanzoom>

        





      </g>

        <!--links/edges-->
        <!-- {#each linksShifted as link} -->
        <!--each entry of beziers is the path string for a specific link-->
          <!-- <path
            style={pathStyle(link,link.classLabel)}
            d={pathString(link)}
            use:visTools.tooltip={`${link.decisionInSource}<br>${link.value} ${link.value===1?"sample":"samples"}`}
          /> -->
          <!-- {#if link.value > 0}
            <text text-anchor="middle" x={link.x1} y={link.y1} dy=-10 style="font: 14px sans-serif;">
              {link.classLabel[0]}
            </text>
          {/if} -->
        <!-- {/each} -->

        <!--nodes-->
        <!-- {#each root.descendants() as node} -->
          <!-- <g class="nodes">  -->
            <!-- use:visTools.tooltip={`${node.data.samples} ${node.data.samples===1?"sample":"samples"}`} -->
            <!-- <rect width={nodeWidth(node)} height={nodeHeight(node)} /> -->
            <!-- <text text-anchor="middle" dx={nodeWidth(node)/2} dy={nodeHeight(node)*0.75} style="font: 14px sans-serif; text-align: left;"> -->
              <!-- {labelText(node)} -->
            <!-- </text> -->
          <!-- </g> -->
        <!-- {/each} -->
          
    </svg>

  </div>  
</div>

<!--CSS-->
<style>

  .flex-column {
    display: flex;
    flex-direction: column;
    /*gap: 10px;*/
    box-sizing: border-box;

    & > .flex-item {
        overflow-y: auto;
        overflow-x: hidden;
    }
  }

  .flex-row {
    display: flex;
    flex-direction: row;
    /*gap: 10px;*/
    padding: 8px;
    box-sizing: border-box;
  }

  .flex-item {
    flex: 1;
    /* border: dotted 5px rgba(0, 131, 11, 0.692);
    padding: 2px;
    margin: 2px; */
    background-color: whitesmoke;
  }

  p {
    text-align: center;
    margin: 10px 0px;
  }

  nav {
    /* align-self: flex-end; */
    padding: 2px 0px;

    & > a {
      padding: 0px 8px 0px 2px;
    }
  }

  .nodes {
    stroke-linejoin: round;
    stroke-width: 2; 
    stroke-opacity: 0.9;
  }

  rect{
    fill: transparent;
    stroke: black;
  }

</style>
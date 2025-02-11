<!--JavaScript-->
<script>
  import * as visTools from './visToolbox.svelte.js'; // zoom and tooltips
  import { computeShiftedLinks } from './linkShifting.js';
  import * as d3 from 'd3';
  
  // boolean variable that determines whether data about nodes, links, etc. is visible
  // (for testing purposes)
  let visible = $state();

  let { data } = $props();
  const { title, properties, hierarchy, csv } = data;


  /* TREE GROWING VIS */

  // height and width of node rectangles
  const rectWidth = 150,
  //const rectWidth = properties.num_samples, 
        leafRectWidth = rectWidth - 10, 
        rectHeight = 20, 
        leafRectHeight = rectHeight;
  const linkWidthFactor = 
        rectWidth / properties.train_samples;
  // number of classes in the data set
  const classNames = properties.class_names;
  const nClasses = classNames.length;

  // Color scheme for nodes (according to class/label)
  const color = d3.scaleOrdinal(d3.schemeObservable10);
  // Set the array of class names as the domain of the color scheme 
  const dom = classNames;
  color.domain(dom);



  // Width and height of node rectangles (leaves different from inner nodes)
  const nodeWidth = (d) => d.children ? rectWidth : leafRectWidth;
  const nodeHeight = (d) => d.children ? rectHeight : leafRectHeight;


  // Function that determines the label text for nodes
  const labelText = (node) => (
    `no. samples: ${properties.train_samples}\n`
    + `class distribution: ${properties.v}`
  )



</script>

<!--HTML-->

<div class="flex-column" style="width: 100%; height: 100%;">

  <!-- Title and Nav Bar -->
  <div class="flex-row">
    <h1 style="margin: 0;">{ title }</h1>
    <div class="flex-item"></div>

    <nav>
      <a href="/">home</a>
    </nav>    
  </div>

  <!-- Tree Vis -->
  <div class="flex-row flex-item">
    
    <svg id="tree-svg" class="flex-item" viewBox={viewBoxDimensions}>
      <!-- <g use:visTools.initPanzoom> -->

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
        {#each root.descendants() as node}
          <g class="nodes"> <!-- use:visTools.tooltip={`${node.data.samples} ${node.data.samples===1?"sample":"samples"}`} -->
            <rect width={nodeWidth(node)} height={nodeHeight(node)} />
            <text text-anchor="middle" dx={nodeWidth(node)/2} dy={nodeHeight(node)*0.75} style="font: 14px sans-serif; text-align: left;">
              {labelText(node)}
            </text>
          </g>
        {/each}
          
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

  nav {
    /* align-self: flex-end; */
    padding: 2px 0px;

    & > a {
      padding: 0px 8px 0px 2px;
    }
  }

  #info-checkbox {
    padding: 2px 0px 0px 40px;
  }

  #info {
    overflow: scroll;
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
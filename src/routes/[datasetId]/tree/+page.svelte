<!--JavaScript-->
<script>
  import * as visTools from '$lib/vis/visToolbox.svelte.js'; // zoom and tooltips
  import { computeShiftedLinks } from '$lib/vis/linkShifting.js';
  import * as d3 from 'd3';
  
  // boolean variable that determines whether data about nodes, links, etc. is visible
  // (for testing purposes)
  let visible = $state();

  let { data } = $props();
  const { title, properties, hierarchy } = data;


  /* TREE LAYOUT COMPUTATION */

  // Height and width of the rectangles that represent nodes
  const rectWidth = 150,
  //const rectWidth = properties.numSamples, 
        leafRectWidth = rectWidth - 10, 
        rectHeight = 20, 
        leafRectHeight = rectHeight;
  const maxLinkWidthFactor = 
        rectWidth / properties.trainSamples;
  
  let linkWidthFactor = $state(maxLinkWidthFactor);

  // number of classes in the data set
  const targetValues = properties.targetValues;
  const nClasses = targetValues.length;

  // Color scheme for nodes (according to class/label)
  const color = d3.scaleOrdinal(d3.schemeObservable10);
  // Set the array of class names as the domain of the color scheme 
  const dom = targetValues;
  color.domain(dom);

  // Compute the tree width; this approach will allow the width of the
  // SVG to scale according to the breadth (width) of the tree layout.
  const root = d3.hierarchy(hierarchy[0]);
  const dx = rectWidth * 1; // "width" of the nodes, i.e. space between node and its neighbours
  // flexible height drawing
  const dy = 250;
  //const dy = height / (root.height + 1); // space between the levels of the tree, for fixed height
  const height = dy * (root.height + 0.5);// dy * (root.height + 1);

  // Create a tree layout.
  const tree = d3.tree().nodeSize([dx, dy]);
  
  // Sort the tree and apply the layout.
  // Is this even needed? what does it do exactly?
  // root.sort((a, b) => d3.ascending(a.data.name, b.data.name));
  tree(root);

  // Compute the extent of the tree.
  let x0 = Infinity;
  let x1 = -x0; // init as minus infinity
  root.each(d => {
    if (d.x > x1) x1 = d.x; // this will find the (position of the) rightmost node (leaf)
    if (d.x < x0) x0 = d.x; // this will find the (position of the) leftmost node (leaf)
  });

  // Compute the adjusted width of the tree.
  const width = x1 - x0 + dx ; // pos(leftmost-leaf) - post(rightmost-leaf) + the nodewidth as buffer

  // Extract the node positions from the tree layout.
  let nodePositions = new Array(root.descendants().length);
  root.each(d => nodePositions[d.data.id] = { x: d.x, y: d.y } );

  // Make array containing the ids of nodes that are connected by a link
  const linksIds = [];
  root.links().forEach( d => 
    linksIds.push([d.source.data.id, d.target.data.id])
  );

  const links = [];
  root.links().forEach( (link) => {
    // console.log(`Pushing link to array 'links': (x0: ${link.source.x}, y0: ${link.source.y}, x1: ${link.target.x}, y1: ${link.target.y})`);
    links.push({ 
        x0: link.source.x, y0: link.source.y, 
        x1: link.target.x, y1: link.target.y,
        trainClassDistribution: link.target.data.trainClassDistribution   
        // values: {class0: value0, class1: value1, class2: value2, ...}
    });
  });

  console.log(`-----------------------------------------targetValues: `);
  console.log(targetValues);
  console.log(typeof(targetValues[0]));

  let linksShifted = $derived(computeShiftedLinks(root,targetValues,linkWidthFactor));
  
  /* END OF TREE LAYOUT COMPUTATION */


  /* TEMPLATE LITERALS USED IN HTML PART (VIS) */  
  
  // Build template literal for SVG viewBox dimensions
  const viewBoxDimensions = `${x0-(dx/2)} ${-dy/4} ${width} ${height}`;

  // Width and height of node rectangles (leaves different from inner nodes)
  const nodeWidth = (d) => d.children ? rectWidth : leafRectWidth;
  const nodeHeight = (d) => d.children ? rectHeight : leafRectHeight;

  // Define transform template literal for nodes (g elements) (shifting)
  const nodeTransform = (d) => 
        `translate(${d.x-(nodeWidth(d)/2)},${d.y-(nodeHeight(d)/2)})`;

  // Function that determines the label text for nodes
  const labelText = (node) => (
    node.data.feature ? 
        // feature is defined => node is not a leaf
        // check featureType: 
        (node.data.featureType === "numerical" ?
        // if "numerical", write feature name and threshold, 
            `${node.data.feature} ≤ ${Math.round(node.data.threshold*1000)/1000}` :
        // if "categorical", write feature name and all feature values
            `${node.data.feature}?` //: [${node.data.threshold}]`
        ) : // not a leaf
        `class: ${node.data.classLabel}` // leaf
  )

  // Path string generator function for Bézier curves
  // C x1,y1  x2,y2  x,y -- x1,y1: control point 1; x2,y2: control point 2
  const pathString = (link) => 
    // `M${link.x0},${link.y0} ` + ` L${link.x1},${link.y1}`;
    `M${link.x0},${link.y0} ` +
    `C${link.x0},${(link.y1+link.y0)/2}` +
    ` ${link.x1},${(link.y1+link.y0)/2}` +
    ` ${link.x1},${link.y1}`;
  
  // Define template literal for the style of the path elements (i.e. links),
  // colour of the link encodes the class (c) it belongs to.
  /* const pathStyle = (link,cn) => 
      `fill: none; stroke: ${color(cn)}; stroke-width: ${linkWidth(link,cn)};`; */
  const pathStyle = (link) => 
      `fill: none; stroke: ${color(link.classLabel)}; stroke-width: ${link.value * linkWidthFactor};`;
  
  /* END OF TEMPLATE LITERALS FOR VIS (HTML PART) */


  console.log(root.children[0]);
  // console.log(links);
  $inspect(linksShifted);
  // $inspect(shiftedLinks);

</script>

<!--HTML-->

<div class="flex-column" style="width: 100%; height: 100%;">

  <div class="flex-row">

    <h1 style="margin: 0;">{ title }</h1>
    <div class="flex-item"></div>

    <nav>
      <a href="/">back</a>
    </nav>
    
  </div>


  <div class="flex-row">

    <div>
      <input id="info-checkbox" type="checkbox" bind:checked={visible} />
      <label for="info-checkbox">Show info about variables/data</label>
    </div>

    <div>
      <input type="range" id="linkwidthfactor" name="linkwidthfactor" 
             min="0.01" max={maxLinkWidthFactor} step="0.01" 
             bind:value={linkWidthFactor} />
             <!-- oninput={() => linksShifted = computeShiftedLinks(root,targetValues,linkWidthFactor)} -->
      <label for="linkwidthfactor">Link width factor</label>
    </div>
  </div>

  <div class="flex-row flex-item">
    
    {#if visible}
      <div id="info" class="flex-item">
        <!-- <p>shift: {shiftLinksAtSource(root)}</p>
        <p>path strings, shifted at target, with widths:
          {#each linksShifted as ls}
            <li>{pathString(ls)}&nbsp;</li>
          {/each}
        </p> -->
        <!-- <p>viewBox dimensions: {viewBoxDimensions}</p> -->
        <!-- <p>node positions: 
          {#each nodePositions as nodePos}
            {nodePos.x}, {nodePos.y} &nbsp;
          {/each}
        </p> -->
        <p>links:
          {#each links as link}
            <li>
              source: {link.x0}, {link.y0}; 
              target: {link.x1}, {link.y1}; 
              trainClassDistribution:   
                {#each targetValues as cn}
                  {link.trainClassDistribution[cn]}&nbsp;
                {/each}
            </li>
          {/each}
        </p>
        <p>links shifted:
          {#each linksShifted as link}
            <li>
              source: {link.x0}, {link.y0}; 
              target: {link.x1}, {link.y1};
              class:  {link.classLabel};
              value:  {link.value}&nbsp;
            </li>
          {/each}
        </p>
        <!-- <p>{nClasses} classes: {targetValues}</p> -->
        <!-- <p>links (pos):</p>
          <ol>
            {#each links as link}
              <li>
                {link.x0} {link.y0} {link.x1} {link.y1}, 
                {#each targetValues as cn}
                  {cn}: {link.widths[cn]}&nbsp;
                {/each}
              </li>
            {/each}
          </ol> -->
        <!-- <p>shift amounts at target:</p>
        <ul>
          {#each root.descendants() as node}
            <li>
              links with target node {node.data.id}: 
              {#each targetValues as cn}
                {cn} {shiftLinksAtTarget(node)[cn]};&nbsp;
              {/each}  
            </li>
          {/each}
        </ul> -->

      </div>
    {/if}
    
    <div class="flex-item" style="overflow: hidden;">
      <svg id="tree-svg" style="height: 100%; width: 100%;" viewBox={viewBoxDimensions} use:visTools.initPanzoom>

        <!--links/edges-->
        {#each linksShifted as link}
        <!--each entry of beziers is the path string for a specific link-->
          <path
            style={pathStyle(link)}
            d={pathString(link)}
            use:visTools.tooltip={`${link.decisionInSource}<br>${link.value} ${link.value===1?"sample":"samples"}`}
          />
          {#if link.value > 0}
            <text text-anchor="middle" x={link.x1} y={link.y1} dy=-10 style="font: 14px sans-serif;">
              {link.classLabel[0]}
            </text>
          {/if}
        {/each}
  
        <!--nodes-->
        {#each root.descendants() as node}
          <g class="nodes" transform={nodeTransform(node)}
            use:visTools.tooltip={`${node.data.numSamples} ${node.data.numSamples===1?"sample":"samples"}`}
          >
            <rect width={nodeWidth(node)} height={nodeHeight(node)} />
            <text text-anchor="middle" dx={nodeWidth(node)/2} dy={nodeHeight(node)*0.75} style="font: 14px sans-serif; text-align: left;">
              {labelText(node)}
            </text>
          </g>
        {/each}
            
      </svg>
    </div>
    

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
    border: dotted 5px rgba(0, 131, 11, 0.692);
    padding: 2px;
    margin: 2px;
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
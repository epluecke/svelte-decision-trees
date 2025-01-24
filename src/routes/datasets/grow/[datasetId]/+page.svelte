<!--JavaScript-->
<script>
  import * as d3 from 'd3';
  import panzoom from 'panzoom';
  // tooltip package
	import tippy, {followCursor} from 'tippy.js';


  function tooltip(node, content) {
		$effect(() => {
			const tooltip = tippy(node, { 
        followCursor: 'true',
        plugins: [followCursor],
        allowHTML: true,
        content: content
      });

			return tooltip.destroy;
		});
	}

  // boolean variable that determines whether data about nodes, links, etc. is visible
  // (for testing purposes)
  let visible = $state();

  let { data } = $props();
  const { dataset } = data;

	let instance;

  function initPanzoom(node) {
    instance = panzoom(node, {
      //transformOrigin: {x: 0.75, y: 0.5},
      maxZoom: 10,
      minZoom: 0.5,
      //initialZoom: 1,
      bounds: true,
      boundsPadding: 0.01,
      smoothScroll: false
    });
	}


  /* HELPER FUNCTIONS FOR SHIFTING LINKS IN X-DIRECTION */
  /* parameter: node (node Object)
   * returns: a dict Object with the classNames as keys and the shift amount 
   * (ignoring the linkWidthFactor) for the part of the link representing the 
   * respective class.
   */
  // CAUTION/NOTE: in this implementation, the resulting array also contains shift
  // values for the root as target node, but this is never used, since the root
  // does not have a parent.
  
  const shiftLinksAtTarget = (node) => { 

    let shifts = new Object();

    shifts[classNames[0]] = (node.data.value[classNames[0]] - node.data.samples)/ 2;
    // first (leftmost) link is shifted to the right by half its width; for all others
    // the shift amount is computed as the shift amount of the previous (left "neighbour") 
    // link plus half the width of the previous link (left "neighbour") plus half its own width
    for (let k = 1; k < nClasses; k++) {
      shifts[classNames[k]] = shifts[classNames[k-1]] + (
                                node.data.value[classNames[k]] 
                                + node.data.value[classNames[k-1]]
                              ) / 2;
    }
    return shifts;
  };

  /* parameter: node (node Object)
   * returns: an Object that is a nested dict, with classNames as first-level keys, 
   * ids of the node's children as second-level keys, and the shift amount 
   * (ignoring the linkWidthFactor) for the respective parts of the links as values.
   */
  const shiftLinksAtSource = (node) => {

    let shifts = new Object();
    const children = node.children;
    const m = children.length;

    for (let i = 0; i < nClasses; i++) {
      shifts[classNames[i]] = new Object();
      for (let j = 0; j < children.length; j++) {
        if (i === 0 && j === 0) {
          shifts[classNames[i]][children[j].data.id] = (
              children[j].data.value[classNames[i]] 
              - node.data.samples
              ) / 2;
        }
        // else: i > 0 || j > 0
        else if (j === 0) { // && i > 0
          shifts[classNames[i]][children[j].data.id] = 
              shifts[classNames[i-1]][children[m-1].data.id] + (
                children[m-1].data.value[classNames[i-1]]
                + children[0].data.value[classNames[i]]
              ) / 2;
        }
        else { // j > 0 
          shifts[classNames[i]][children[j].data.id] = 
              shifts[classNames[i]][children[j-1].data.id] + (
                children[j-1].data.value[classNames[i]]
                + children[j].data.value[classNames[i]]
              ) / 2;
        }
      }    
    }
    return shifts;
  };


  // Height and width of the rectangles that represent nodes
  const rectWidth = 150,
  //const rectWidth = dataset.properties.num_samples, 
        leafRectWidth = rectWidth - 10, 
        rectHeight = 20, 
        leafRectHeight = rectHeight;
  const maxLinkWidthFactor = 
        rectWidth / dataset.properties.train_samples;
  
  let linkWidthFactor = $state(maxLinkWidthFactor);

  // number of classes in the data set
  const classNames = dataset.properties.class_names;
  const nClasses = classNames.length;

  // Color scheme for nodes (according to class/label)
  const color = d3.scaleOrdinal(d3.schemeObservable10);
  // Set the array of class names as the domain of the color scheme 
  const dom = classNames;
  color.domain(dom);

  // Compute the tree width; this approach will allow the width of the
  // SVG to scale according to the breadth (width) of the tree layout.
  const root = d3.hierarchy(dataset.hierarchy[0]);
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


  console.log(root);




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
  let nodePositions =  new Array(root.descendants().length);
  root.each(d => nodePositions[d.data.id] = { x: d.x, y: d.y } );

  // Make array containing the ids of nodes that are connected by a link
  const linksIds = [];
  root.links().forEach( d => 
    linksIds.push([d.source.data.id, d.target.data.id])
  );

  const links = [];
  root.links().forEach( (link) => {
    links.push({ 
        x0: link.source.x, y0: link.source.y, 
        x1: link.target.x, y1: link.target.y,
        values: link.target.data.value   
        // values: {class0: value0, class1: value1, class2: value2, ...}
    });
  });

  /* 
  const shift = (link, factor) => {
    return { 
        // source coordinates, shifted x
        x0: link.x0 
            + factor *
              shiftLinksAtSource(link.source)[cn][link.target.data.id], 
				y0: link.y0, 
        // target coordinates, shifted x
				x1: link.x1
            + factor *
              shiftLinksAtTarget(link.target)[cn], 
				y1: link.y1,
        // associated class label
        classLabel: cn,
        // link width
        value: link.target.data.value[cn]
        // value: {class0: value0, class1: value1, class2: value2, ...}
    };
  };

  let shiftedLinks = $derived(links.map((link) => shift(link,linkWidthFactor)));   
  */
  
  /* 
  function addXShift(link, factor) {
		return {x0: link.x0 + factor * shiftt, 
						y0: link.y0, 
						x1: link.x1 + factor * shiftt, 
						y1: link.y1};
	} 
  */

  /*
   * Make new Array that contains the links split by class,
   * with partial data for source and target nodes (only 
   * what is needed for the visualisation), and shifted 
   * x-coordinates (such that the links do not overlap at
   * their start and end points).
   */  
  const computeLinksShifted = () => {
    const linksShifted = [];
    root.links().forEach( (link) => {
      classNames.forEach( (cn) => {
        linksShifted.push({ 
          // source coordinates, shifted x
          x0: link.source.x 
              + linkWidthFactor *
                shiftLinksAtSource(link.source)[cn][link.target.data.id], 
          y0: link.source.y, 
          // target coordinates, shifted x
          x1: link.target.x 
              + linkWidthFactor *
                shiftLinksAtTarget(link.target)[cn], 
          y1: link.target.y,
          // associated class label
          classLabel: cn,
          // link width -- value: {class0: value0, class1: value1, class2: value2, ...}
          value: link.target.data.value[cn], 
          // partial data from source node
          /* source: {
            feature: link.source.data.feature,
            featureType: link.source.data.featureType,
            threshold: link.source.data.threshold,
            label: link.source.data.label,
            samples: link.source.data.samples
          }, */
          // split / decision made in source node of this link
          decisionInSource: `${link.source.data.feature}` 
            + (
              link.source.data.featureType === "categorical"?
                ` = ${link.source.data.threshold[link.source.children.findIndex((d) => d === link.target)]}` //d.children.findIndex((c) => c == link.target)
                : ( // if condition below is true, link.target is first/left child of link.source
                    link.source.children.findIndex((d) => d === link.target) === 0 ? " ≤ " : " > "
                  ) + `${link.source.data.threshold}`
            )
          /* // partial data from target node
          target: {
            feature: link.target.data.feature,
            featureType: link.target.data.featureType,
            threshold: link.target.data.threshold,
            label: link.target.data.label,
            samples: link.target.data.samples
          } */
        });
      }
      );  
    });
    return linksShifted;
  };

  let linksShifted = $state(computeLinksShifted());

  // TEMPLATE LITERALS USED IN HTML PART (VIS)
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
        `class: ${node.data.label}` // leaf
  )

  // Path string generator function for Bézier curves
  // C x1,y1  x2,y2  x,y -- x1,y1: control point 1; x2,y2: control point 2
  const pathString = (link) => 
    // `M${link.x0},${link.y0} ` + ` L${link.x1},${link.y1}`;
    `M${link.x0},${link.y0} ` +
    `C${link.x0},${(link.y1+link.y0)/2}` +
    ` ${link.x1},${(link.y1+link.y0)/2}` +
    ` ${link.x1},${link.y1}`;
  
  // Width of the part of link that belongs to class cn (maybe we can skip this and 
  // insert it directly into the definition of pathStyle ..?)
  //const linkWidth = (link,cn) => link.values[cn] * linkWidthFactor;
  const linkWidth = (link) => link.value * linkWidthFactor;
  
  // Define template literal for the style of the path elements (i.e. links),
  // colour of the link encodes the class (c) it belongs to.
  /* const pathStyle = (link,cn) => 
      `fill: none; stroke: ${color(cn)}; stroke-width: ${linkWidth(link,cn)};`; */
  const pathStyle = (link) => 
      `fill: none; stroke: ${color(link.classLabel)}; stroke-width: ${linkWidth(link)};`;

  
  /* end of template literals */



  /* console.log(root.links());
  console.log(links); */
  $inspect(linksShifted);
  // $inspect(shiftedLinks);



  // try some stuff: click on node -> some action happens
  //variable Init
	let count = $state(0);
	//function to be called on click
	function incrementCount() {
		//incremtent
		count++
	}



</script>

<!--HTML-->

<div class="flex-column" style="width: 100%; height: 100%;">

  <div class="flex-row">

    <h1 style="margin: 0;">{dataset.title}</h1>
    <div class="flex-item"></div>

    <nav>
      <a href="/datasets">back</a>
      <a href="/">home</a>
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
             bind:value={linkWidthFactor}
             oninput={() => linksShifted = computeLinksShifted()}/>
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
              values:   
                {#each classNames as cn}
                  {link.values[cn]}&nbsp;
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
        <!-- <p>{nClasses} classes: {classNames}</p> -->
        <!-- <p>links (pos):</p>
          <ol>
            {#each links as link}
              <li>
                {link.x0} {link.y0} {link.x1} {link.y1}, 
                {#each classNames as cn}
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
              {#each classNames as cn}
                {cn} {shiftLinksAtTarget(node)[cn]};&nbsp;
              {/each}  
            </li>
          {/each}
        </ul> -->

      </div>
    {/if}
    

    <svg id="tree-svg" class="flex-item" viewBox={viewBoxDimensions}>
      <g use:initPanzoom>

        <!--links/edges-->
        {#each linksShifted as link}
        <!--each entry of beziers is the path string for a specific link-->
          <path
            style={pathStyle(link,link.classLabel)}
            d={pathString(link)}
            use:tooltip={`${link.decisionInSource}<br>${link.value} ${link.value===1?"sample":"samples"}`}
          />
          {#if link.value > 0}
            <text text-anchor="middle" x={link.x1} y={link.y1} dy=-10 style="font: 14px sans-serif;">
              {link.classLabel[0]}
            </text>
          {/if}
        {/each}

        <!--nodes-->
        {#each root.descendants() as node}
          <!-- svelte-ignore a11y_click_events_have_key_events -->
          <g class="nodes" transform={nodeTransform(node)}
            use:tooltip={`${node.data.samples} ${node.data.samples===1?"sample":"samples"}`}
            onclick={incrementCount}
          >
            <rect width={nodeWidth(node)} height={nodeHeight(node)} />
            <text text-anchor="middle" dx={nodeWidth(node)/2} dy={nodeHeight(node)*0.75} style="font: 14px sans-serif; text-align: left;">
              <!-- {labelText(node)} -->
              {count}
            </text>
          </g>
        {/each}
          
      </g>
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
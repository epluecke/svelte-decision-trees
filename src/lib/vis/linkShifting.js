/* HELPER FUNCTIONS FOR SHIFTING LINKS IN X-DIRECTION */
  
/* parameter: node (node Object)
 * returns: a dict Object with the targetValues as keys and the shift amount 
 * (ignoring the linkWidthFactor) for the part of the link representing the 
 * respective class.
 */
// NOTE: the resulting array also contains shift values for the root as the 
// target node, but this is never used, since the root does not have a parent.
const shiftLinksAtTarget = ( node, targetValues ) => { 

  let shifts = new Object();

  // console.log(`targetValues: ${targetValues}`)

  // for (let index = 0; index < targetValues.length; index++) {
  //   console.log(`node.data.trainClassDistribution[targetValues[${index}]]: ${node.data.trainClassDistribution[targetValues[index]]}`);
  // }    
  // console.log(`node.data.numTrainSamples: ${node.data.numTrainSamples}`);

  shifts[targetValues[0]] = (node.data.trainClassDistribution[targetValues[0]] - node.data.numTrainSamples)/ 2;

  // console.log(`shifts[targetValues[0]]: ${shifts[targetValues[0]]}`)
  
  // first (leftmost) link is shifted to the right by half its width; for all others
  // the shift amount is computed as the shift amount of the previous (left "neighbour") 
  // link plus half the width of the previous link (left "neighbour") plus half its own width
  for (let k = 1; k < targetValues.length; k++) {
    shifts[targetValues[k]] = shifts[targetValues[k-1]] + (
                              node.data.trainClassDistribution[targetValues[k]] 
                              + node.data.trainClassDistribution[targetValues[k-1]]
                            ) / 2;
  }

  // console.log(`shifts dict: values ${Object.values(shifts)}`)

  return shifts;
};

/* parameter: node (node Object)
 * returns: an Object that is a nested dict, with targetValues as first-level keys, 
 * ids of the node's children as second-level keys, and the shift amount 
 * (ignoring the linkWidthFactor) for the respective parts of the links as values.
 */
// const shiftLinksAtSource = ( node, targetValues ) => {
const shiftLinksAtSource_groupByClassLabel = ( node, targetValues ) => {

  let shifts = new Object();
  const children = node.children;
  const m = children.length;

  for (let i = 0; i < targetValues.length; i++) {
    shifts[targetValues[i]] = new Object();
    for (let j = 0; j < children.length; j++) {
      if (i === 0 && j === 0) {
        shifts[targetValues[i]][children[j].data.id] = (
            children[j].data.trainClassDistribution[targetValues[i]] 
            - node.data.numTrainSamples
            ) / 2;
      }
      else if (j === 0) { // && i > 0
        shifts[targetValues[i]][children[j].data.id] = 
            shifts[targetValues[i-1]][children[m-1].data.id] + (
              children[m-1].data.trainClassDistribution[targetValues[i-1]]
              + children[j].data.trainClassDistribution[targetValues[i]]
            ) / 2;
      }
      else { // j > 0 
        shifts[targetValues[i]][children[j].data.id] = 
            shifts[targetValues[i]][children[j-1].data.id] + (
              children[j-1].data.trainClassDistribution[targetValues[i]]
              + children[j].data.trainClassDistribution[targetValues[i]]
            ) / 2;
      }
    }    
  }
  // console.log("-------- SHIFTS ---------");
  // console.log(shifts);

  return shifts;
};

/* parameter: node (node Object)
 * returns: an Object that is a nested dict, with ids of the node's children as first-level keys, 
 * targetValues as second-level keys, and the shift amount (ignoring the linkWidthFactor) 
 * for the respective parts of the links as values.
 */
const shiftLinksAtSource_groupByTargetNode = ( node, targetValues ) => {

  let shifts = new Object();
  const children = node.children;
  const n = targetValues.length;

  for (let i = 0; i < children.length; i++) {
    shifts[children[i].data.id] = new Object();
    for (let j = 0; j < n; j++) {
      // 1st child, 1st target value => leftmost link
      if (i === 0 && j === 0) {
        shifts[children[i].data.id][targetValues[j]] = (
            children[i].data.trainClassDistribution[targetValues[j]] 
            - node.data.numTrainSamples
            ) / 2;
      }
      // 
      else if (j === 0) { // && i > 0
        shifts[children[i].data.id][targetValues[j]] = 
            shifts[children[i-1].data.id][targetValues[n-1]] + (
              children[i-1].data.trainClassDistribution[targetValues[n-1]]
              + children[i].data.trainClassDistribution[targetValues[j]]
            ) / 2;
      }
      else { // j > 0 
        shifts[children[i].data.id][targetValues[j]] = 
            shifts[children[i].data.id][targetValues[j-1]] + (
              children[i].data.trainClassDistribution[targetValues[j-1]]
              + children[i].data.trainClassDistribution[targetValues[j]]
            ) / 2;
      }
    }    
  }
  // console.log("-------- SHIFTS ---------");
  // console.log(shifts);

  return shifts;
};

/*
 * Make new Array that contains the links split by class, with partial data for 
 * source and target nodes (only what is needed for the visualisation), and shifted 
 * x-coordinates (such that the links do not overlap at their start and end points).
 */  
export const computeShiftedLinks = ( root, targetValues, linkWidthFactor ) => {

  const linksShifted = [];

  root.links().forEach( (link) => {
    targetValues.forEach( (cn) => {

      // console.log(`link.source.x: ${link.source.x}, linkWidthFactor: ${linkWidthFactor}, shiftLinksAtSource_groupByTargetNode(link.source,targetValues)[link.target.data.id][cn]: ${shiftLinksAtSource_groupByTargetNode(link.source,targetValues)[link.target.data.id][cn]}`);
      // console.log("link.source");
      // console.log(link.source);
      // console.log("targetValues");
      // console.log(targetValues);
      // console.log(typeof(targetValues[0]))
      // console.log(`link.target.data.id: ${link.target.data.id}`);
      // console.log("shiftLinksAtTarget(link.target,targetValues):");
      // console.log(shiftLinksAtTarget(link.target,targetValues));
      // console.log(Object.keys(shiftLinksAtTarget(link.target,targetValues)))

      linksShifted.push({ 
        // source coordinates, shifted x
        x0: link.source.x
            + linkWidthFactor * shiftLinksAtSource_groupByTargetNode(link.source,targetValues)[link.target.data.id][cn],  
            // + linkWidthFactor * shiftLinksAtSource_groupByClassLabel(link.source,targetValues)[cn][link.target.data.id], 
        y0: link.source.y, 
        // target coordinates, shifted x
        x1: link.target.x 
            + linkWidthFactor * shiftLinksAtTarget(link.target,targetValues)[cn], 
        y1: link.target.y,
        // associated class label
        classLabel: cn,
        // link width -- trainClassDistribution: {class0: value0, class1: value1, class2: value2, ...}
        value: link.target.data.trainClassDistribution[cn], 
        // partial data from source node
        /* source: {
          feature: link.source.data.feature,
          featureType: link.source.data.featureType,
          threshold: link.source.data.threshold,
          classLabel: link.source.data.classLabel,
          numTrainSamples: link.source.data.numTrainSamples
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
          classLabel: link.target.data.classLabel,
          numTrainSamples: link.target.data.numTrainSamples
        } */
      });
    }
    );  
  });
  // console.log("linksShifted: ");
  // console.log(linksShifted);
  return linksShifted;
};

/*
 * Second Version of the above method: Does almost the same -- also splits links by class
 * and assigns x-coordinates in the same way -- but y-coordinates are assigned differently,
 * namely in such a way that links start/end at the boundary of their source/target node.
 */  
export const computeShiftedLinks_Grow = ( root, targetValues, nodeHeight, linkWidthFactor ) => {
  const linksShifted = [];
  root.links().forEach( (link) => {
    targetValues.forEach( (cn) => {
      linksShifted.push({ 
        // source coordinates, shifted x
        x0: link.source.x 
            + linkWidthFactor *
              shiftLinksAtSource_groupByTargetNode(link.source,targetValues)[link.target.data.id][cn], 
              // shiftLinksAtSource_groupByClassLabel(link.source,targetValues)[cn][link.target.data.id], 
        y0: link.source.y + nodeHeight, 
        // target coordinates, shifted x
        x1: link.target.x 
            + linkWidthFactor *
              shiftLinksAtTarget(link.target,targetValues)[cn], 
        y1: link.target.y,
        // associated class label
        classLabel: cn,
        // link width -- trainClassDistribution: {class0: value0, class1: value1, class2: value2, ...}
        value: link.target.data.trainClassDistribution[cn], 
        // partial data from source node
        /* source: {
          feature: link.source.data.feature,
          featureType: link.source.data.featureType,
          threshold: link.source.data.threshold,
          classLabel: link.source.data.classLabel,
          numTrainSamples: link.source.data.numTrainSamples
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
          classLabel: link.target.data.classLabel,
          numTrainSamples: link.target.data.numTrainSamples
        } */
      });
    }
    );  
  });
  return linksShifted;
};
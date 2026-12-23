    Overview 

This project is a data visualization of Electric vehicles sales within the United States of America. 


Hover over any state on the map to see how many plug-in EVs are registered there and, where the state publishes it, the three most registered models.


    WireFrame 

https://wireframe.cc/nkA3xT


    Functionality & MVPs

- Display data while hovering over a state 
- Filter data by year 
- Ability to see which car manufacture sold the most Electric Vehicles	



      Technologies, Libraries and API’s

- HTML5
- CSS
- Javascript 
- D3.js 
- chart.js




      Implementation Timeline 

Day 1 
Research and collect data
Learn the d3.js library to generate graphs and maps 

Day 2
Render maps and graphs 

Day 3 
Add data to graphs 
Add functionality to maps and graphs 

Day 4 

Add Styling 
Add links to GitHub and linkedin


      Data

Nothing on the map is typed in by hand. `npm run refresh-data` pulls the latest
numbers from three public sources, writes `data/state-evs.json` and rebuilds the page:

- Totals for every state: US Department of Energy, Alternative Fuels Data Center
  (https://afdc.energy.gov/vehicle-registration). Electric + plug-in hybrid.
- Top models for 14 states: Atlas EV Hub state EV registration data
  (https://www.atlasevhub.com/materials/state-ev-registration-data/),
  made available under the Open Database License.
- Top models for Washington: Washington State Department of Licensing open data API
  (https://data.wa.gov/Transportation/Electric-Vehicle-Population-Data/f6w7-q2d2).

These are vehicle registrations, not sales: sales by state and model are not
published for free. States that do not publish model data show their total only.


      Running it

- `npm install`
- `npm run build` (or `npm run watch` while developing)
- `npm test`
- Open `index.html` in a browser

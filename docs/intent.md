# Intent: the Virtual-Velo MVP

## Problem

Bycicle touring is a popular activity to travel and explore the world. However, this is activity available mainly for yonger and well fit individuals who can mange dificult trails and weather environment changes. Recent COVID-19 pandemic restricted poeple travel in countries and outside boarders. With more aging groups of population and various conditions that limit mobility and physical strength such travel is not possible.

## Proposed Outcome

Virtual-Velo is a virtual physical-wellness platform that enables anyone virtually visit places anywhere in the world while biking. Anyone can ride around the globe with this simple app, visit places, have fun and get movement for health and wellness while at it.
Using Google maps street view and simple stationary bike-trainer connected to computer, one can pedal to move through various routes, explore views in a virtual experience like riding on real roads.

### Sections

- **Home**, the landing page: where users start. Provide simple design with basic information about the app. Instructions how to register, use this app or start a ride. Usefull links and help information on setup, troubleshooting, registration and user login. User login is NOt for MVP.
- **Journey**, the starting a journey displays a screen map in current user location with 3-5 preset markers on the map. Markers are point of interest, can use them as default places to strat a ride. User can also move around the map and place a pin on any visible road location to start a ride. Once the ride is started the view loads a split page with navigation map on the left, and larger size street view on the right. The navigation map displays the rider icon placed on location where user selected on prior screen. 

### Look and feel

The look follows Virtual-Velo's brand guidelines, which take priority over any general design guidance. The MVP is light mode, designed for a laptop or desktop screen.

## Constraints

- The technology in `docs/TECH_STACK.md`.
- It runs locally with one documented command that works on Mac, Linux and Windows, and needs internet connection to use maps.
- The app requiresa Google Map API key to fully function. Without a key the vew will be as developer preview only.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- Not in the MVP: sign-in, user accounts or several users; save your own rides; save and display the post rout maps for user; creating group rider activity; importing or exporting data.

## Success criteria

1. Someone non-technical can start Virtual-Velo with the one documented command, open it in a browser and land on the starting home view, with basic exaplantion and navigation to strat a ride.
2. User can intuitevly select start location or drop a pin directly on the map where to start the trail.
3. Once staring location selected user can move on the map view by clicking or taping screen and move in the view
4. With connected IoT device to a bike-trainer, device links to the app and sends events. These events will act as button actions to move forward oin the map street view.
5. When user moves on steet view either with button-clicks or direct from bike-trainer the left side map will display position icon and move the icon with view movement. This indicating rider current position on the trail. 

## Open questions

- Sign-in, and user registration will need some type of DB storage and storage for credentials.
- Several people sharing the same ride data, and a record where they have visited on virtual tur are for a later intent.
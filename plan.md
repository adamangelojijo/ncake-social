# To Do
Test the node map with multiple users.
Implement Phase 1


# Phase 1

Camera Bounds & Constraints: Restricting panning and zooming boundaries so users don't accidentally scroll off into empty space.
Clustering & Performance Tuning: Optimizing node rendering so that as your database grows to hundreds of profiles and circles, the Skia canvas maintains its 60fps frame rate.
Visual Polish: Upgrading node markers with custom avatars, active online status indicators, and expanding circle boundaries representing real-time member densities.
Neon Orbital Rings
Smart Suggestion API

# Profile Management
for the profile management and login module
account creation/sign in
page just for editing account, bio, number of connections
all social circles

# Social Circle Logic
a connection is only formed when two people connect with each other, there can be a connection invite
anyone can create a new social circle and can invite any connection to it, to invite someone they must be a connection and they have to accept the invitation to join.
when two people are not connected with each other and they join a circle whos invited by a mutual, they have the option to connect with each other
two types of social circles, weak social circle where not everyone is connected to each other and strong social circle where everyone is connected.
let weak social circles be dotted circles.
each social circle can have an admin, the person who prompted the beginning of the circle or the person who made a social circle and invited people

also remove any mention of a town or house or anything related to that as we dont want that concept included in the MVP.
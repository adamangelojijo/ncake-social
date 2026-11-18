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
to request to join a circle, the request goes to the entire circle's chat where majority has to vote yes to add the person who requested the join 

also remove any mention of a town or house or anything related to that as we dont want that concept included in the MVP.

# Social Circle To Fix
i made a social circle, it placed it on a random spot in the map, why is it required to place a social circle, just detect whoever is in the social circle and make one on the map instead.
tackle the concept of overlapping social circles
after making one and then leaving it, it still stays on the map with nothing in it. fix this
find out if social circle logic is in mapview, if it is then make it more modular since we'll be making a lot of changes to the social circle logic



# SC fix 2
the nodes seem a little cramped, space them out more but dont loose the venn diagram aspect. 
I want social circles to have their own overview page where we can see the current social circles that we're in.
each social circle that is in this overview can be opened and we can see the members of the circle and put in a placeholder chat screen for that circle
also since we have the venn diagram lets remove the individual concentric circles around the node in the map, instead lets color code the group names whenever we tap on a node in their description.
a connections page where we can dm a connection, put a placeholder chat screen for now. 
lets work on the chat feature once we get to that phase.
also it still seems like nodes that are not in a circle are still being caught in it, i hope this will be fixed after everything is spaced out more

# SC fix 3
lets do a combination of a few of the ideas, let the base map just be a node map with no circles and let it be similar to the obsidian node map so that real life friend groups who are mutually more tight knit (using connections) are clustered together, now let there be an option to switch map view to a social circle map where its basically idea 1 and idea 3, grey everything not connected out. make this as modular as possible

# issue
a lot of people will be in multiple circles, not just one. how do we tackle this issue? will this mean there will be no node in their respective social circles

# Profile & Circle management
have the option to add a status thatll pop up above the node like a small thinking bubble whenever you zoom into the node or tap the node
Let the admin of a circle edit it, like a group bio and profile picture (add placeholders for now)



# Camera & Map
i want the dotted concentric circles to slowly spin also i'd like to make the map look more lively like its actual people on the map.
also whichever user is logged in, i'd like their connections and social circles more apparent



# The future
City wise Map, College wise map, different ways of looking at social circles (metaballs).
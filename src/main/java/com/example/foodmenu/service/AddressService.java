
package com.example.foodmenu.service;

import com.example.foodmenu.entity.Address;
import com.example.foodmenu.entity.User;
import com.example.foodmenu.repository.AddressRepository;
import com.example.foodmenu.repository.UserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class AddressService {

    private final AddressRepository addressRepository;
    private final UserRepository userRepository;

    public AddressService(
            AddressRepository addressRepository,
            UserRepository userRepository) {
        this.addressRepository = addressRepository;
        this.userRepository = userRepository;
    }

    private User getUser(String username) {
        return userRepository.findByUsername(username)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "User not found"
                        ));
    }

    public List<Address> getMyAddresses(String username) {
        User user = getUser(username);
        return addressRepository.findByUserId(user.getId());
    }

    public Address addAddress(Address address, String username) {
        User user = getUser(username);

        address.setId(null);
        address.setUserId(user.getId());

        List<Address> existingAddresses =
                addressRepository.findByUserId(user.getId());

        if (existingAddresses.isEmpty()) {
            address.setDefaultAddress(true);
        } else if (address.isDefaultAddress()) {
            existingAddresses.forEach(existing -> {
                existing.setDefaultAddress(false);
                addressRepository.save(existing);
            });
        }

        return addressRepository.save(address);
    }

    // Find an address belonging to the logged-in user
    private Address getAddress(String addressId, String userId) {
        return addressRepository.findByIdAndUserId(addressId, userId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Address not found"
                        ));
    }

    // Update an existing address
    public Address updateAddress(
            String addressId,
            Address updatedAddress,
            String username) {

        User user = getUser(username);

        Address existingAddress =
                getAddress(addressId, user.getId());

        existingAddress.setLabel(updatedAddress.getLabel());
        existingAddress.setFullName(updatedAddress.getFullName());
        existingAddress.setMobileNumber(updatedAddress.getMobileNumber());
        existingAddress.setHouseNumber(updatedAddress.getHouseNumber());
        existingAddress.setStreet(updatedAddress.getStreet());
        existingAddress.setLandmark(updatedAddress.getLandmark());
        existingAddress.setCity(updatedAddress.getCity());
        existingAddress.setState(updatedAddress.getState());
        existingAddress.setPincode(updatedAddress.getPincode());

        if (updatedAddress.isDefaultAddress()) {
            addressRepository.findByUserId(user.getId())
                    .forEach(address -> {
                        address.setDefaultAddress(false);
                        addressRepository.save(address);
                    });

            existingAddress.setDefaultAddress(true);
        }

        return addressRepository.save(existingAddress);
    }

    // Set an address as default
    public Address setDefaultAddress(
            String addressId,
            String username) {

        User user = getUser(username);

        Address selectedAddress =
                getAddress(addressId, user.getId());

        addressRepository.findByUserId(user.getId())
                .forEach(address -> {
                    address.setDefaultAddress(false);
                    addressRepository.save(address);
                });

        selectedAddress.setDefaultAddress(true);

        return addressRepository.save(selectedAddress);
    }

    // Delete an address
    public void deleteAddress(
            String addressId,
            String username) {

        User user = getUser(username);

        Address address =
                getAddress(addressId, user.getId());

        boolean wasDefault = address.isDefaultAddress();

        addressRepository.delete(address);

        // Assign another saved address as default if necessary
        if (wasDefault) {
            List<Address> remainingAddresses =
                    addressRepository.findByUserId(user.getId());

            if (!remainingAddresses.isEmpty()) {
                Address newDefault = remainingAddresses.get(0);
                newDefault.setDefaultAddress(true);
                addressRepository.save(newDefault);
            }
        }
    }

}

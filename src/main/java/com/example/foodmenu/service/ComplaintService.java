package com.example.foodmenu.service;

import com.example.foodmenu.entity.Complaint;
import com.example.foodmenu.repository.ComplaintRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class ComplaintService {

    private final ComplaintRepository complaintRepository;

    public ComplaintService(ComplaintRepository complaintRepository) {
        this.complaintRepository = complaintRepository;
    }

    public Complaint addComplaint(Complaint complaint) {
        complaint.setCreatedAt(LocalDateTime.now());
        if (complaint.getStatus() == null || complaint.getStatus().isBlank()) {
            complaint.setStatus("PENDING");
        }
        return complaintRepository.save(complaint);
    }

    public List<Complaint> getAllComplaints() {
        return complaintRepository.findAll();
    }
    public Complaint updateComplaintStatus(String id, String status) {
        Complaint complaint = complaintRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Complaint not found"));

        complaint.setStatus(status);

        return complaintRepository.save(complaint);
    }
}